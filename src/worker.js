const ORIGINS = ['https://shaperush.me', 'https://www.shaperush.me'];
const MAX_PER_SEC = 450;      // generous ceiling on points per second of play
const MIN_PLAY_SEC = 5;
const MAX_SESSIONS_PER_HOUR = 60;
const MAX_SUBMITS_PER_HOUR = 10;
const BLOCKED = /(fuck|shit|cunt|nigg|fagg|rape|nazi|hitler)/i;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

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

async function top(env, limit = 20) {
  const { results } = await env.DB.prepare(
    'SELECT name, score, level, created FROM scores ORDER BY score DESC, created ASC LIMIT ?'
  ).bind(limit).all();
  return results.map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, level: r.level, created: r.created }));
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
    return JSON.parse(text);
  } catch { return null; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);

    if (url.pathname === '/api/scores' && req.method === 'GET') {
      return json({ scores: await top(env) });
    }

    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (!originOk(req)) return json({ error: 'Forbidden' }, 403);
    const ip = await ipHash(req);
    const now = Date.now();

    if (url.pathname === '/api/start') {
      const hourAgo = now - 3600_000;
      const n = await env.DB.prepare('SELECT COUNT(*) AS c FROM sessions WHERE ip = ? AND started > ?').bind(ip, hourAgo).first();
      if (n.c >= MAX_SESSIONS_PER_HOUR) return json({ error: 'Too many games. Try again later.' }, 429);
      const id = crypto.randomUUID();
      await env.DB.prepare('INSERT INTO sessions (id, started, ip) VALUES (?, ?, ?)').bind(id, now, ip).run();
      await env.DB.prepare('DELETE FROM sessions WHERE started < ?').bind(now - 86400_000).run();
      return json({ token: id });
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

      const hourAgo = now - 3600_000;
      const recent = await env.DB.prepare('SELECT COUNT(*) AS c FROM scores WHERE ip = ? AND created > ?').bind(ip, hourAgo).first();
      if (recent.c >= MAX_SUBMITS_PER_HOUR) return json({ error: 'Too many submissions. Try again later.' }, 429);

      const s = await env.DB.prepare('SELECT started, used, ip FROM sessions WHERE id = ?').bind(b.token).first();
      if (!s || s.used || s.ip !== ip) return json({ error: 'That game has already been submitted.' }, 409);
      const secs = (now - s.started) / 1000;
      if (secs < MIN_PLAY_SEC || score > secs * MAX_PER_SEC || level > 2 + Math.floor(secs / 20) || cleared > secs * 3 + 3)
        return json({ error: 'Score rejected.' }, 422);

      const used = await env.DB.prepare('UPDATE sessions SET used = 1 WHERE id = ? AND used = 0').bind(b.token).run();
      if (!used.meta.changes) return json({ error: 'That game has already been submitted.' }, 409);
      await env.DB.prepare('INSERT INTO scores (name, score, level, cleared, created, ip) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(name, score, level, cleared, now, ip).run();
      const better = await env.DB.prepare('SELECT COUNT(*) AS c FROM scores WHERE score > ?').bind(score).first();
      return json({ ok: true, name, rank: better.c + 1, scores: await top(env) });
    }

    return json({ error: 'Not found' }, 404);
  },
};
