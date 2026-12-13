const ORIGINS = ['https://shaperush.me', 'https://www.shaperush.me'];
const MAX_PER_SEC = 2000;     // generous ceiling on points per second of play (power-ups and multipliers raise real scores)
const MAX_PER_CLEAR = 7500;   // best case for one clear: 200 base x5 combo x1.25 tier x6 bonus
const MIN_PLAY_SEC = 5;
const MAX_SESSIONS_PER_HOUR = 90;
const MAX_SUBMITS_PER_HOUR = 20;
const MAX_TALLY_PER_POST = 500;      // shapes one request can add
const MAX_TALLY_PER_HOUR = 4000;     // shapes one IP can add per hour (a real player clears roughly 3 a second at the very most)
const BLOCKED = /(fuck|shit|cunt|nigg|fagg|rape|nazi|hitler)/i;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const GROUP_RE = /^[A-Z0-9]{4,8}$/;
// Shape Recall (/recall/): one passed round is worth at most ~505 points (100% match, full timer, x2 combo).
const RECALL_MAX_PER_PASS = 520;
const RECALL_MIN_ROUND_SEC = 2.5; // shortest memorise time plus both flips

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await env.DB.batch([
        env.DB.prepare('CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, score INTEGER NOT NULL, level INTEGER NOT NULL, cleared INTEGER NOT NULL, created INTEGER NOT NULL, ip TEXT NOT NULL)'),
        env.DB.prepare('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, started INTEGER NOT NULL, ip TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0)'),
        env.DB.prepare('CREATE TABLE IF NOT EXISTS daily_scores (day TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, level INTEGER NOT NULL, cleared INTEGER NOT NULL, created INTEGER NOT NULL, ip TEXT NOT NULL, PRIMARY KEY (day, name))'),
        env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_daily_score ON daily_scores(day, score DESC, created ASC)'),
        env.DB.prepare('CREATE TABLE IF NOT EXISTS group_scores (grp TEXT NOT NULL, day TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, level INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (grp, day, name))'),
        env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_group_score ON group_scores(grp, day, score DESC)'),
        env.DB.prepare('CREATE TABLE IF NOT EXISTS counter (id INTEGER PRIMARY KEY CHECK (id = 1), shapes INTEGER NOT NULL DEFAULT 0)'),
        env.DB.prepare('INSERT OR IGNORE INTO counter (id, shapes) VALUES (1, 0)'),
        env.DB.prepare('CREATE TABLE IF NOT EXISTS tally_ip (ip TEXT NOT NULL, hour INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (ip, hour))'),
        env.DB.prepare('CREATE TABLE IF NOT EXISTS recall_scores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, score INTEGER NOT NULL, rounds INTEGER NOT NULL, passed INTEGER NOT NULL, created INTEGER NOT NULL, ip TEXT NOT NULL)'),
        env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_recall_score ON recall_scores(score DESC, created ASC)'),
      ]);
      const info = await env.DB.prepare('PRAGMA table_info(sessions)').all();
      const cols = info.results.map((r) => r.name);
      if (!cols.includes('mode')) await env.DB.prepare("ALTER TABLE sessions ADD COLUMN mode TEXT NOT NULL DEFAULT 'endless'").run();
      if (!cols.includes('day')) await env.DB.prepare("ALTER TABLE sessions ADD COLUMN day TEXT NOT NULL DEFAULT ''").run();
    })().catch((e) => { schemaReady = null; throw e; });
  }
  return schemaReady;
}

async function ipHash(req) {
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('shaperush:' + ip));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const n = raw.normalize('NFKC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  if (n.length < 1 || BLOCKED.test(n.replace(/[ _.-]/g, ''))) return null;
  return n;
}

const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);

const rows = (results) => results.map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, level: r.level, created: r.created }));

async function top(env, limit = 20, since = 0) {
  const { results } = await env.DB.prepare(
    'SELECT name, score, level, created FROM scores WHERE created > ? ORDER BY score DESC, created ASC LIMIT ?'
  ).bind(since, limit).all();
  return rows(results);
}

async function topDaily(env, day, limit = 20) {
  const { results } = await env.DB.prepare(
    'SELECT name, score, level, created FROM daily_scores WHERE day = ? ORDER BY score DESC, created ASC LIMIT ?'
  ).bind(day, limit).all();
  return rows(results);
}

async function topGroup(env, grp, day, limit = 20) {
  const { results } = await env.DB.prepare(
    'SELECT name, score, level, created FROM group_scores WHERE grp = ? AND day = ? ORDER BY score DESC, created ASC LIMIT ?'
  ).bind(grp, day, limit).all();
  return rows(results);
}

async function total(env) {
  const r = await env.DB.prepare('SELECT shapes FROM counter WHERE id = 1').first();
  return r ? r.shapes : 0;
}

async function topRecall(env, limit = 5) {
  const { results } = await env.DB.prepare(
    'SELECT name, score, rounds, created FROM recall_scores ORDER BY score DESC, created ASC LIMIT ?'
  ).bind(limit).all();
  return results.map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, rounds: r.rounds, created: r.created }));
}

function originOk(req) {
  const o = req.headers.get('origin');
  if (!o) return false;
  return ORIGINS.includes(o) || new URL(req.url).hostname === 'localhost';
}

async function readJson(req) {
  try {
    const text = await req.text();
    if (text.length > 2000) return null;
    return text ? JSON.parse(text) : {};
  } catch { return null; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { await ensureSchema(env); } catch { return json({ error: 'Scoreboard unavailable' }, 503); }
    const now = Date.now();

    if (req.method === 'GET') {
      if (url.pathname === '/api/scores') {
        const since = url.searchParams.get('range') === 'week' ? now - 7 * 86400_000 : 0;
        return json({ scores: await top(env, 20, since) });
      }
      if (url.pathname === '/api/recall/scores') {
        const n = Math.min(20, Math.max(1, parseInt(url.searchParams.get('limit'), 10) || 5));
        return json({ scores: await topRecall(env, n) });
      }
      if (url.pathname === '/api/daily') {
        const q = url.searchParams.get('day');
        const day = q && DAY_RE.test(q) ? q : utcDay(now);
        return json({ day, scores: await topDaily(env, day) });
      }
      if (url.pathname === '/api/group') {
        const code = (url.searchParams.get('code') || '').toUpperCase();
        if (!GROUP_RE.test(code)) return json({ error: 'Bad code' }, 400);
        const q = url.searchParams.get('day');
        const day = q && DAY_RE.test(q) ? q : utcDay(now);
        return json({ day, code, scores: await topGroup(env, code, day) });
      }
      if (url.pathname === '/api/total') return json({ total: await total(env) });
      return json({ error: 'Not found' }, 404);
    }

    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (!originOk(req)) return json({ error: 'Forbidden' }, 403);
    const ip = await ipHash(req);

    if (url.pathname === '/api/start') {
      const b = (await readJson(req)) || {};
      const mode = b.mode === 'daily' ? 'daily' : b.mode === 'recall' ? 'recall' : 'endless';
      const hourAgo = now - 3600_000;
      const n = await env.DB.prepare('SELECT COUNT(*) AS c FROM sessions WHERE ip = ? AND started > ?').bind(ip, hourAgo).first();
      if (n.c >= MAX_SESSIONS_PER_HOUR) return json({ error: 'Too many games. Try again later.' }, 429);
      const id = crypto.randomUUID();
      await env.DB.prepare('INSERT INTO sessions (id, started, ip, mode, day) VALUES (?, ?, ?, ?, ?)').bind(id, now, ip, mode, utcDay(now)).run();
      await env.DB.prepare('DELETE FROM sessions WHERE started < ?').bind(now - 86400_000).run();
      return json({ token: id });
    }

    if (url.pathname === '/api/tally') {
      const b = await readJson(req);
      const n = b && Number.isInteger(b.n) ? b.n : 0;
      if (n < 1 || n > MAX_TALLY_PER_POST) return json({ error: 'Bad request' }, 400);
      const hour = Math.floor(now / 3600_000);
      await env.DB.prepare('INSERT OR IGNORE INTO tally_ip (ip, hour, n) VALUES (?, ?, 0)').bind(ip, hour).run();
      const added = await env.DB.prepare('UPDATE tally_ip SET n = n + ? WHERE ip = ? AND hour = ? AND n + ? <= ?').bind(n, ip, hour, n, MAX_TALLY_PER_HOUR).run();
      if (added.meta.changes) await env.DB.prepare('UPDATE counter SET shapes = shapes + ? WHERE id = 1').bind(n).run();
      await env.DB.prepare('DELETE FROM tally_ip WHERE hour < ?').bind(hour - 2).run();
      return json({ total: await total(env) });
    }

    if (url.pathname === '/api/scores') {
      const b = await readJson(req);
      if (!b) return json({ error: 'Bad request' }, 400);
      const name = cleanName(b.name);
      const score = Number.isInteger(b.score) ? b.score : -1;
      const level = Number.isInteger(b.level) ? b.level : -1;
      const cleared = Number.isInteger(b.cleared) ? b.cleared : -1;
      if (!name) return json({ error: 'Pick a different name (1 to 12 letters or numbers).' }, 400);
      if (typeof b.token !== 'string' || score < 1 || score > 10_000_000 || level < 1 || level > 200 || cleared < 1 || cleared > 100_000)
        return json({ error: 'Bad request' }, 400);
      let group = null;
      if (b.group != null) {
        group = String(b.group).toUpperCase();
        if (!GROUP_RE.test(group)) group = null;
      }

      const hourAgo = now - 3600_000;
      const recent = await env.DB.prepare('SELECT COUNT(*) AS c FROM sessions WHERE ip = ? AND started > ? AND used = 1').bind(ip, hourAgo).first();
      if (recent.c >= MAX_SUBMITS_PER_HOUR) return json({ error: 'Too many submissions. Try again later.' }, 429);

      const s = await env.DB.prepare('SELECT started, used, ip, mode, day FROM sessions WHERE id = ?').bind(b.token).first();
      if (!s || s.used || s.ip !== ip) return json({ error: 'That game has already been submitted.' }, 409);
      if (s.mode === 'recall') return json({ error: 'Score rejected.' }, 422);
      const secs = (now - s.started) / 1000;
      if (secs < MIN_PLAY_SEC || score > secs * MAX_PER_SEC || score > cleared * MAX_PER_CLEAR || level > 2 + Math.floor(secs / 20) || cleared > secs * 3 + 3)
        return json({ error: 'Score rejected.' }, 422);
      if (s.mode === 'daily' && level > 6) return json({ error: 'Score rejected.' }, 422);

      const used = await env.DB.prepare('UPDATE sessions SET used = 1 WHERE id = ? AND used = 0').bind(b.token).run();
      if (!used.meta.changes) return json({ error: 'That game has already been submitted.' }, 409);

      if (s.mode === 'daily') {
        const day = DAY_RE.test(s.day) ? s.day : utcDay(s.started);
        await env.DB.prepare(
          'INSERT INTO daily_scores (day, name, score, level, cleared, created, ip) VALUES (?, ?, ?, ?, ?, ?, ?) ' +
          'ON CONFLICT(day, name) DO UPDATE SET score = excluded.score, level = excluded.level, cleared = excluded.cleared, created = excluded.created, ip = excluded.ip WHERE excluded.score > daily_scores.score'
        ).bind(day, name, score, level, cleared, now, ip).run();
        if (group) {
          await env.DB.prepare(
            'INSERT INTO group_scores (grp, day, name, score, level, created) VALUES (?, ?, ?, ?, ?, ?) ' +
            'ON CONFLICT(grp, day, name) DO UPDATE SET score = excluded.score, level = excluded.level, created = excluded.created WHERE excluded.score > group_scores.score'
          ).bind(group, day, name, score, level, now).run();
        }
        const mine = await env.DB.prepare('SELECT score FROM daily_scores WHERE day = ? AND name = ?').bind(day, name).first();
        const better = await env.DB.prepare('SELECT COUNT(*) AS c FROM daily_scores WHERE day = ? AND score > ?').bind(day, mine.score).first();
        return json({ ok: true, name, mode: 'daily', day, rank: better.c + 1, scores: await topDaily(env, day) });
      }

      await env.DB.prepare('INSERT INTO scores (name, score, level, cleared, created, ip) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(name, score, level, cleared, now, ip).run();
      const better = await env.DB.prepare('SELECT COUNT(*) AS c FROM scores WHERE score > ?').bind(score).first();
      return json({ ok: true, name, mode: 'endless', rank: better.c + 1, scores: await top(env) });
    }

    if (url.pathname === '/api/recall/scores') {
      const b = await readJson(req);
      if (!b) return json({ error: 'Bad request' }, 400);
      const name = cleanName(b.name);
      const score = Number.isInteger(b.score) ? b.score : -1;
      const rounds = Number.isInteger(b.rounds) ? b.rounds : -1;
      const passed = Number.isInteger(b.passed) ? b.passed : -1;
      if (!name) return json({ error: 'Pick a different name (1 to 12 letters or numbers).' }, 400);
      if (typeof b.token !== 'string' || score < 1 || passed < 1 || passed > 10_000 || rounds < passed || rounds > passed + 3)
        return json({ error: 'Bad request' }, 400);

      const recent = await env.DB.prepare('SELECT COUNT(*) AS c FROM sessions WHERE ip = ? AND started > ? AND used = 1').bind(ip, now - 3600_000).first();
      if (recent.c >= MAX_SUBMITS_PER_HOUR) return json({ error: 'Too many submissions. Try again later.' }, 429);

      const s = await env.DB.prepare('SELECT started, used, ip, mode FROM sessions WHERE id = ?').bind(b.token).first();
      if (!s || s.used || s.ip !== ip || s.mode !== 'recall') return json({ error: 'That game has already been submitted.' }, 409);
      const secs = (now - s.started) / 1000;
      if (score > passed * RECALL_MAX_PER_PASS || secs < rounds * RECALL_MIN_ROUND_SEC) return json({ error: 'Score rejected.' }, 422);

      const used = await env.DB.prepare('UPDATE sessions SET used = 1 WHERE id = ? AND used = 0').bind(b.token).run();
      if (!used.meta.changes) return json({ error: 'That game has already been submitted.' }, 409);
      await env.DB.prepare('INSERT INTO recall_scores (name, score, rounds, passed, created, ip) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(name, score, rounds, passed, now, ip).run();
      const better = await env.DB.prepare('SELECT COUNT(*) AS c FROM recall_scores WHERE score > ?').bind(score).first();
      return json({ ok: true, name, rank: better.c + 1, scores: await topRecall(env) });
    }

    return json({ error: 'Not found' }, 404);
  },
};
