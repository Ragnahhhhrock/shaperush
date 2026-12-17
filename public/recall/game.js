/* Shape Recall: see the card, memorise it, draw it from memory. */
(() => {
'use strict';
const { SHAPES, buildCard, judge } = window.RecallJudge;
const $ = id => document.getElementById(id);
const ev = (n, p) => { try { window.gtag && gtag('event', n, p || {}); } catch (e) {} };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1; const col = {};

/* colours come from the CSS tokens */
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
function readCols() { for (const k of ['bg', 'ink', 'card', 'soft', 'red', 'blue', 'green', 'sun', 'pink', 'grid', 'rule']) { probe.style.color = `var(--${k})`; col[k] = getComputedStyle(probe).color; } }
function resize() { DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); readCols(); }
addEventListener('resize', resize); resize();
const partCol = i => [col.blue, col.red, col.green][i % 3];
const TILT = -0.0262; // the card rests 1.5 degrees off square, like a card dropped on a desk

/* audio + haptics */
let ac = null;
const Sfx = window.RecallSfx;
// one AudioContext, made on the first tap (browsers need a gesture). Music starts then, on the menu too.
function audio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iPhone: play even with the silent switch on
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
  if (ac.state === 'suspended') ac.resume();
  Sfx && Sfx.init(ac);
  if (Music && Music.on && !paused) Music.start(ac);
}
addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
const sfx = (name, ...a) => { if (Sfx) Sfx[name](...a); };
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* state */
const FLIP = reduce ? .01 : .45;
let st = 'menu', paused = false, ph = 0;
let round = 1, lives = 3, score = 0, combo = 0, passed = 0, accSum = 0, played = 0;
let card = null, ink = [], drawing = null, res = null, memT = 3, drawT = 8, fx = [], lastTick = 99, penAt = null;
let best = 0, myName = ''; try { best = +localStorage.getItem('shaperecall-best') || 0; myName = localStorage.getItem('shaperecall-name') || ''; } catch (e) {}
let token = null, top = null, lastRun = null;
const Music = window.RecallMusic, Tut = window.RecallTutorial;

const geo = () => { const room = H - 64 - 78 - 210, C = Math.max(180, Math.min(W - 32, 380, room)); return { C, x: (W - C) / 2, y: 64 + 78 + Math.max(0, (room - C) / 2) }; };
/* template space (0..100) to screen */
const sx = (g, p) => [g.x + g.C * (.06 + .88 * p[0] / 100), g.y + g.C * (.06 + .88 * p[1] / 100)];
const untilt = e => { const g = geo(), cx = g.x + g.C / 2, cy = g.y + g.C / 2, dx = e.clientX - cx, dy = e.clientY - cy, c = Math.cos(-TILT), n = Math.sin(-TILT); return [dx * c - dy * n, dx * n + dy * c, g]; };
const toT = e => { const [rx, ry, g] = untilt(e), h = g.C / 2, x = Math.min(h, Math.max(-h, rx)) + h, y = Math.min(h, Math.max(-h, ry)) + h; return [(x / g.C - .06) / .88 * 100, (y / g.C - .06) / .88 * 100]; };

/* a hand-drawn look for the marker version: dense points pushed around by two slow waves */
function wobble(st) {
  const d = []; for (let i = 1; i < st.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]) / 2)); for (let j = 0; j < n; j++) d.push([st[i - 1][0] + (st[i][0] - st[i - 1][0]) * j / n, st[i - 1][1] + (st[i][1] - st[i - 1][1]) * j / n]); }
  d.push(st[st.length - 1]);
  const f1 = 2 + Math.random() * 2, f2 = 6 + Math.random() * 3, p1 = Math.random() * 6.28, p2 = Math.random() * 6.28;
  return d.map((p, i) => { const t = i / (d.length - 1) * 6.28; return [p[0] + .9 * Math.sin(f1 * t + p1) + .35 * Math.sin(f2 * t + p2), p[1] + .9 * Math.cos(f1 * t + p2) + .35 * Math.cos(f2 * t + p1)]; });
}
const shapesFor = r => (r < 4 ? 1 : r < 8 ? 2 : 3);
const memTime = (n, r) => Math.max(1.6 + .9 * n, 3.4 + 1.1 * (n - 1) - .12 * r);
const drawTime = (n, r) => Math.max(5 + 2 * n, 9 + 3 * (n - 1) - .25 * r);

function hud() {
  $('score').textContent = score; $('rnd').textContent = round;
  $('lives').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives);
  $('combo').textContent = combo > 1 ? `x${combo}` : '';
}
function setUI() {
  const inkOk = ink.some(s => s.length > 1);
  $('ctl').hidden = st !== 'draw';
  $('done').disabled = !inkOk; $('clear').disabled = !ink.length;
  $('verdict').hidden = st !== 'result';
}

function start() {
  round = 1; lives = 3; score = 0; combo = 0; passed = 0; accSum = 0; played = 0; fx = [];
  $('menu').hidden = $('over').hidden = $('paused').hidden = true; paused = false; $('hud').hidden = false; Tut && Tut.stop();
  audio();
  token = null;
  fetch('/api/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'recall' }) })
    .then(r => (r.ok ? r.json() : null)).then(j => { if (j && j.token) token = j.token; }).catch(() => {});
  ev('game_start', { game: 'recall', best_score: best });
  startRound();
}
function startRound() {
  const n = shapesFor(round), tier = round < 3 ? 1 : round < 6 ? 2 : 3;
  const pool = Object.keys(SHAPES).filter(k => SHAPES[k].tier <= tier), keys = [];
  while (keys.length < n) keys.push(pool.splice(Math.random() * pool.length | 0, 1)[0]);
  card = buildCard(keys, Math.random() * 2 | 0);
  card.rough = card.parts.map(pt => pt.strokes.map(wobble));
  memT = memTime(n, round); drawT = drawTime(n, round);
  ink = []; drawing = null; res = null; st = 'show'; ph = 0; lastTick = 99; hud(); setUI(); sfx('deal');
  ev('round_start', { game: 'recall', round, shapes: n });
}

function finishDraw() {
  if (st !== 'draw') return;
  drawing = null; sfx('pencilUp'); Music && Music.setTense(false);
  const left = Math.max(0, drawT - ph);
  res = judge(ink.filter(s => s.length > 1), card);
  played++; accSum += res.acc;
  let pts = 0;
  if (res.pass) {
    combo++; passed++;
    pts = Math.round((50 + res.acc * 1.5 + left * 6) * (1 + Math.min(combo - 1, 10) * .1)); score += pts;
    buzz(15);
  } else { combo = 0; lives--; buzz(120); }
  const ok = res.pass; setTimeout(() => { if (ok) sfx('pass', combo); else { sfx('fail'); sfx('lifeLost'); } }, FLIP * 1000);
  res.pts = pts;
  ev('round_end', { game: 'recall', round, shapes: card.keys.length, pass: res.pass ? 1 : 0, accuracy: res.acc, points: pts });
  st = 'reveal'; ph = 0; hud(); setUI(); sfx('flip');
}

function verdictWord(r) {
  if (r.empty) return 'No drawing';
  if (r.pass) return r.acc >= 85 ? 'Spot on' : r.acc >= 70 ? 'Great' : 'Good enough';
  return r.acc >= 35 ? 'Not quite' : 'Way off';
}
function showVerdict() {
  const v = $('verdict'), n = card.keys.length, ok = res.parts.filter(p => p.pass).length;
  v.className = 'verdict ' + (res.pass ? 'pass' : 'fail');
  $('vw').textContent = verdictWord(res);
  const detail = n > 1 ? `${ok} of ${n} shapes matched` : `${res.acc}% match`;
  $('vd').textContent = res.pass ? `${detail} · +${res.pts}` : `${detail} · you lost a heart`;
  $('next').textContent = lives <= 0 ? 'See results' : 'Next round';
  setUI(); $('next').focus({ preventScroll: true });
}
function next() {
  if (st !== 'result') return;
  if (lives <= 0) return gameOver();
  round++; startRound();
}
function gameOver() {
  st = 'over'; setUI(); Music && Music.setTense(false); $('hud').hidden = true;
  lastRun = { score, rounds: round, passed, token };
  const avg = played ? Math.round(accSum / played) : 0;
  const isBest = score > best && score > 0;
  if (isBest) { best = score; try { localStorage.setItem('shaperecall-best', best); } catch (e) {} }
  $('fs').textContent = score; $('fp').textContent = passed; $('fa').textContent = avg + '%';
  $('bestO').textContent = isBest ? 'New best score!' : `Best: ${best}`;
  $('over').hidden = false; sfx('over', isBest);
  offerSubmit();
  ev('game_over', { game: 'recall', score, rounds: round, passed, avg_accuracy: avg, new_best: isBest ? 1 : 0 });
}

/* input */
cv.addEventListener('pointerdown', e => {
  if (st !== 'draw' || paused) return;
  const [rx, ry, g] = untilt(e); if (Math.abs(rx) > g.C / 2 || Math.abs(ry) > g.C / 2) return;
  e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = [toT(e)]; ink.push(drawing); setUI();
  penAt = { p: drawing[0], t: performance.now() }; sfx('pencilDown');
});
cv.addEventListener('pointermove', e => {
  if (!drawing || paused) return;
  for (const p of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) if (drawing.length < 3000) drawing.push(toT(p));
  const q = drawing[drawing.length - 1], t = performance.now();
  if (penAt && t > penAt.t + 8) { sfx('pencilMove', Math.hypot(q[0] - penAt.p[0], q[1] - penAt.p[1]) / 100 / ((t - penAt.t) / 1000)); penAt = { p: q, t }; }
});
const up = () => { if (!drawing) return; drawing = null; sfx('pencilUp'); setUI(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
$('clear').onclick = () => { if (st !== 'draw') return; ink = []; drawing = null; sfx('erase'); setUI(); };
$('done').onclick = finishDraw;
$('next').onclick = next;
addEventListener('keydown', e => { if (e.key !== 'Enter' || paused || e.target.tagName === 'INPUT') return; if (st === 'draw' && ink.some(s => s.length > 1)) finishDraw(); else if (st === 'result') next(); });

/* loop */
let last = performance.now();
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); render(); requestAnimationFrame(frame); }
function update(dt) {
  for (const f of fx) { f.life -= dt; f.y -= 30 * dt; } fx = fx.filter(f => f.life > 0);
  if (paused) return;
  ph += dt;
  if (st === 'show' && ph >= memT) { st = 'flip'; ph = 0; sfx('flip'); }
  else if (st === 'flip' && ph >= FLIP) { st = 'draw'; ph = 0; setUI(); Music && Music.setTense(true); }
  else if (st === 'draw' && ph >= drawT) finishDraw();
  if (st === 'draw') { const left = Math.ceil(drawT - ph); if (left <= 3 && left < lastTick) { lastTick = left; sfx('tick', left === 1); } }
  else if (st === 'reveal' && ph >= FLIP) { st = 'result'; ph = 0; showVerdict(); }
}

/* render */
const FONT_H = '700 {n}px "Caveat",cursive', FONT_B = '{n}px "Patrick Hand",cursive';
const font = (f, n) => f.replace('{n}', n);
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function strokePath(g, strokes) { for (const s of strokes) { ctx.beginPath(); s.forEach((p, i) => { const q = sx(g, p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); } }
const PENCIL = '#2f2f33', PEN = 'c92f26';

/* put the drawing context into the card's moving frame: lift, tilt and a squash that fakes the turn */
function cardFrame(p) {
  const g = geo(), s = Math.sin(Math.PI * p);
  ctx.translate(g.x + g.C / 2, g.y + g.C / 2 - 26 * s); ctx.rotate(TILT + .0436 * s);
  const k = 1 + .06 * s; ctx.scale(k, k * Math.max(.001, Math.abs(Math.cos(Math.PI * p)))); ctx.translate(-g.x - g.C / 2, -g.y - g.C / 2);
}
function shadow(p) {
  const g = geo(), s = Math.sin(Math.PI * p), w = g.C * (.92 + .18 * s), cx = g.x + g.C / 2, cy = g.y + g.C + 14;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, .09 - .03 * s);
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2); gr.addColorStop(0, `rgba(59,47,20,${.4 - .18 * s})`); gr.addColorStop(1, 'rgba(59,47,20,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, 6.283); ctx.fill(); ctx.restore();
}
/* the paper itself, in card space */
function paper(front) {
  const g = geo(), C = g.C, k = C / 326;
  ctx.save(); ctx.shadowColor = 'rgba(60,40,10,.3)'; ctx.shadowBlur = 16 * k; ctx.shadowOffsetY = 7 * k; ctx.fillStyle = col.card; rr(g.x, g.y, C, C, 4); ctx.fill(); ctx.restore();
  ctx.save(); rr(g.x, g.y, C, C, 4); ctx.clip();
  if (front) { ctx.strokeStyle = col.rule; ctx.lineWidth = 1; for (let y = g.y + 46 * k + 31 * k; y < g.y + C; y += 31 * k) { ctx.beginPath(); ctx.moveTo(g.x, y); ctx.lineTo(g.x + C, y); ctx.stroke(); } }
  else { ctx.fillStyle = col.rule; for (let y = g.y + 12 * k; y < g.y + C; y += 24 * k) for (let x = g.x + 12 * k; x < g.x + C; x += 24 * k) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 6.283); ctx.fill(); } }
  ctx.fillStyle = col.red; ctx.globalAlpha = .7; ctx.fillRect(g.x, g.y + 44 * k, C, 2); ctx.globalAlpha = 1; ctx.restore();
  ctx.fillStyle = col.soft; ctx.textAlign = 'left'; ctx.font = font(FONT_B, Math.max(15, 20 * k));
  ctx.fillText(front ? `No. ${round} · ${card.keys.length} ${card.keys.length > 1 ? 'shapes' : 'shape'}` : 'Your turn', g.x + 16 * k, g.y + 31 * k);
}
function marker() {
  const g = geo(); ctx.lineWidth = Math.max(5, g.C * .027); ctx.lineCap = ctx.lineJoin = 'round';
  card.rough.forEach((sts, i) => { ctx.strokeStyle = partCol(i); strokePath(g, sts); });
}
function pencil(g, strokes) { ctx.strokeStyle = PENCIL; ctx.globalAlpha = .9; ctx.lineWidth = Math.max(3.5, g.C * .0138); ctx.lineCap = ctx.lineJoin = 'round'; strokePath(g, strokes); ctx.globalAlpha = 1; }
function bar(frac, color, pulse) {
  const g = geo(), y = g.y - 40, h = 18;
  ctx.fillStyle = col.card; rr(g.x, y, g.C, h, 8); ctx.fill();
  if (frac > 0) { ctx.save(); rr(g.x, y, g.C, h, 8); ctx.clip(); ctx.fillStyle = color; ctx.globalAlpha = pulse ? .6 + .4 * Math.sin(performance.now() / 70) : 1; ctx.fillRect(g.x, y, g.C * Math.min(1, frac), h); ctx.restore(); }
  ctx.strokeStyle = col.ink; ctx.lineWidth = 3; rr(g.x, y, g.C, h, 8); ctx.stroke();
}
function label(txt, sub, color) {
  const g = geo(); ctx.textAlign = 'center'; ctx.fillStyle = color || col.ink; ctx.font = font(FONT_H, 46); ctx.fillText(txt, W / 2, g.y - 58);
  if (sub) { ctx.fillStyle = col.soft; ctx.font = font(FONT_B, 21); ctx.fillText(sub, W / 2, g.y + g.C + 46); }
}
/* red-pen tick or cross, like a marked worksheet */
function mark(g, cell, ok) {
  const [cx, cy, S] = cell, p = sx(g, [cx + S * .86, cy - 2]), u = Math.max(9, g.C * .04);
  ctx.strokeStyle = '#' + PEN; ctx.lineWidth = Math.max(4, g.C * .02); ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
  if (ok) { ctx.moveTo(p[0] - u, p[1]); ctx.lineTo(p[0] - u * .25, p[1] + u * .9); ctx.lineTo(p[0] + u * 1.2, p[1] - u * 1.1); }
  else { ctx.moveTo(p[0] - u, p[1] - u); ctx.lineTo(p[0] + u, p[1] + u); ctx.moveTo(p[0] + u, p[1] - u); ctx.lineTo(p[0] - u, p[1] + u); }
  ctx.stroke();
}
function render() {
  ctx.clearRect(0, 0, W, H);
  if (st === 'menu' || st === 'over' || !card) return;
  const g = geo(); let front = true, p = 0;
  if (st === 'flip') { p = Math.min(1, ph / FLIP); front = p < .5; }
  else if (st === 'reveal') { p = Math.min(1, ph / FLIP); front = p >= .5; }
  else if (st === 'draw') front = false;
  shadow(p);
  ctx.save(); cardFrame(p); paper(front);
  if (front) marker();
  if (st === 'draw') { ctx.save(); rr(g.x, g.y, g.C, g.C, 4); ctx.clip(); pencil(g, ink.filter(s => s.length > 1)); ctx.restore(); }
  if (st === 'result') { pencil(g, res.parts.flatMap(q => q.fitted || [])); card.parts.forEach((pt, i) => mark(g, pt.cell, res.parts[i].pass)); }
  ctx.restore();
  if (st === 'show') { bar(1 - ph / memT, col.sun, memT - ph < 1); label('Memorise!', `Round ${round}`); }
  else if (st === 'flip') { bar(0, col.sun); label('Now draw it'); }
  else if (st === 'draw') { bar(1 - ph / drawT, col.pink, drawT - ph < 2); label('Now draw it', `${card.keys.length > 1 ? 'Draw all ' + card.keys.length + ' shapes' : 'Draw the shape'} · ${Math.ceil(drawT - ph)}s`); }
  else { bar(0, col.sun); label(verdictWord(res) + (res.pass ? '!' : ''), '', res.pass ? '#' + PEN : col.ink); }
}
requestAnimationFrame(frame);

/* pause + buttons */
const pause = () => { if (!['show', 'flip', 'draw', 'reveal', 'result'].includes(st) || paused) return; paused = true; drawing = null; sfx('pencilUp'); Music && Music.pause(); $('paused').hidden = false; $('resume').focus({ preventScroll: true }); ev('game_pause', { game: 'recall', round }); };
$('pause').onclick = pause;
$('resume').onclick = () => { paused = false; $('paused').hidden = true; last = performance.now(); Music && Music.resume(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'Escape' || e.key === 'p') { if (paused) $('resume').click(); else pause(); } });
function goMenu() {
  const wasPaused = paused;
  st = 'menu'; paused = false; card = null; ink = []; drawing = null; res = null; sfx('pencilUp');
  if (Music) { Music.setTense(false); if (wasPaused) Music.resume(); }
  for (const id of ['over', 'paused', 'hud']) $(id).hidden = true; setUI();
  $('menu').hidden = false; $('bestM').textContent = best ? `Your best: ${best}` : '';
  Tut && Tut.play(); loadTop();
}
$('quit').onclick = () => { ev('game_quit', { game: 'recall', round, score }); goMenu(); };
$('menuO').onclick = goMenu;
$('play').onclick = start; $('again').onclick = start;

/* music and sound toggles, on the menu and in the pause panel */
function syncMusic() {
  for (const id of ['musM', 'musP']) $(id).textContent = `Music: ${Music && Music.on ? 'on' : 'off'}`;
  for (const id of ['sfxM', 'sfxP']) $(id).textContent = `Sounds: ${Sfx && Sfx.on ? 'on' : 'off'}`;
}
for (const id of ['musM', 'musP']) $(id).onclick = () => {
  if (!Music) return; audio(); Music.setOn(!Music.on); syncMusic();
  if (Music.on && paused) Music.pause();
  ev('music_toggle', { game: 'recall', on: Music.on ? 1 : 0 });
};
for (const id of ['sfxM', 'sfxP']) $(id).onclick = () => {
  if (!Sfx) return; audio(); Sfx.setOn(!Sfx.on); syncMusic(); sfx('tap');
  ev('sfx_toggle', { game: 'recall', on: Sfx.on ? 1 : 0 });
};
// a soft click on every button
document.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('#sfxM,#sfxP,#done,#clear')) sfx('tap'); });
syncMusic();

/* Top 5 board (Cloudflare Worker + D1, see src/worker.js) */
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function renderTop(list, mine) {
  const ol = $('top5');
  if (!list) { ol.innerHTML = '<li class="empty">Scores are offline right now.</li>'; return; }
  if (!list.length) { ol.innerHTML = '<li class="empty">No scores yet. Be the first!</li>'; return; }
  ol.innerHTML = list.slice(0, 5).map(r => `<li${mine && r.name === mine.name && r.score === mine.score ? ' class="me"' : ''}><b>${r.rank}</b><span>${esc(r.name)}</span><i>${r.score}</i></li>`).join('');
}
let mineHi = null;
async function loadTop() {
  try { const r = await fetch('/api/recall/scores?limit=5', { cache: 'no-store' }); if (!r.ok) throw 0; top = (await r.json()).scores; renderTop(top, mineHi); }
  catch (e) { if (!top) renderTop(null); }
}
function qualifies(sc) { return sc > 0 && (!top || top.length < 5 || sc > top[Math.min(4, top.length - 1)].score); }
function offerSubmit() {
  const box = $('sub'); box.hidden = true; $('subf').hidden = false; $('subp').textContent = 'You made the Top 5! Add your name:'; $('subm').textContent = ''; $('subbtn').disabled = false;
  if (!lastRun.score || !lastRun.passed) return;
  const show = () => { if (st !== 'over' || !qualifies(lastRun.score)) return; $('name').value = myName; box.hidden = false; };
  if (top) show(); else loadTop().then(show);
}
$('subf').onsubmit = async e => {
  e.preventDefault(); const name = $('name').value.trim(); if (!name) return;
  if (!lastRun.token) { $('subm').textContent = "Couldn't reach the scoreboard for this game."; return; }
  $('subbtn').disabled = true; $('subm').textContent = 'Saving…';
  try {
    const r = await fetch('/api/recall/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: lastRun.token, name, score: lastRun.score, rounds: lastRun.rounds, passed: lastRun.passed }) });
    const j = await r.json();
    if (!r.ok) { $('subm').textContent = j.error || 'Score not saved.'; $('subbtn').disabled = r.status === 409; return; }
    sfx('saved'); myName = j.name; try { localStorage.setItem('shaperecall-name', myName); } catch (e2) {}
    top = j.scores; mineHi = { name: j.name, score: lastRun.score };
    $('subp').textContent = j.rank <= 5 ? `Saved! You're #${j.rank}.` : `Saved as #${j.rank}.`;
    $('subf').hidden = true; $('subm').textContent = 'Tap Menu to see the Top 5.';
    ev('score_submit', { game: 'recall', score: lastRun.score, rank: j.rank });
  } catch (e2) { $('subm').textContent = "Couldn't reach the scoreboard. Try again."; $('subbtn').disabled = false; }
};
goMenu();
document.querySelectorAll('.badge a.bimg').forEach(a => a.addEventListener('click', () => ev('badge_click', { game: 'recall' })));
hud();
})();
