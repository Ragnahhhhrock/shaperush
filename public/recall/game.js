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
function readCols() { for (const k of ['bg', 'ink', 'card', 'soft', 'red', 'blue', 'sun', 'grid']) { probe.style.color = `var(--${k})`; col[k] = getComputedStyle(probe).color; } }
function resize() { DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); readCols(); }
addEventListener('resize', resize); resize();
const partCol = i => [col.blue, col.red, col.sun][i % 3];

/* audio + haptics */
let ac = null;
function beep(f, d = .08, type = 'triangle', v = .12) { if (!ac) return; try { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch (e) {} }
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* state */
const FLIP = reduce ? .01 : .45;
let st = 'menu', paused = false, ph = 0;
let round = 1, lives = 3, score = 0, combo = 0, passed = 0, accSum = 0, played = 0;
let card = null, ink = [], drawing = null, res = null, memT = 3, drawT = 8, fx = [];
let best = 0; try { best = +localStorage.getItem('shaperecall-best') || 0; } catch (e) {}

const geo = () => { const C = Math.max(180, Math.min(W - 32, 380, H - 64 - 190)); return { C, x: (W - C) / 2, y: 64 + Math.max(36, (H - 64 - 190 - C) / 2) }; };
/* template space (0..100) to screen */
const sx = (g, p) => [g.x + g.C * (.06 + .88 * p[0] / 100), g.y + g.C * (.06 + .88 * p[1] / 100)];
const toT = e => { const g = geo(), x = Math.min(g.x + g.C, Math.max(g.x, e.clientX)), y = Math.min(g.y + g.C, Math.max(g.y, e.clientY)); return [((x - g.x) / g.C - .06) / .88 * 100, ((y - g.y) / g.C - .06) / .88 * 100]; };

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
  $('menu').hidden = $('over').hidden = $('paused').hidden = true; paused = false;
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } else if (ac.state === 'suspended') ac.resume();
  ev('game_start', { game: 'recall', best_score: best });
  startRound();
}
function startRound() {
  const n = shapesFor(round), tier = round < 3 ? 1 : round < 6 ? 2 : 3;
  const pool = Object.keys(SHAPES).filter(k => SHAPES[k].tier <= tier), keys = [];
  while (keys.length < n) keys.push(pool.splice(Math.random() * pool.length | 0, 1)[0]);
  card = buildCard(keys, Math.random() * 2 | 0);
  memT = memTime(n, round); drawT = drawTime(n, round);
  ink = []; drawing = null; res = null; st = 'show'; ph = 0; hud(); setUI();
  ev('round_start', { game: 'recall', round, shapes: n });
}

function finishDraw() {
  if (st !== 'draw') return;
  drawing = null;
  const left = Math.max(0, drawT - ph);
  res = judge(ink.filter(s => s.length > 1), card);
  played++; accSum += res.acc;
  let pts = 0;
  if (res.pass) {
    combo++; passed++;
    pts = Math.round((50 + res.acc * 1.5 + left * 6) * (1 + Math.min(combo - 1, 10) * .1)); score += pts;
    beep(520 + Math.min(combo, 8) * 50, .12); setTimeout(() => beep(780, .12), 90); buzz(15);
  } else { combo = 0; lives--; beep(130, .3, 'sawtooth', .1); buzz(120); }
  res.pts = pts;
  ev('round_end', { game: 'recall', round, shapes: card.keys.length, pass: res.pass ? 1 : 0, accuracy: res.acc, points: pts });
  st = 'reveal'; ph = 0; hud(); setUI(); beep(300, .06);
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
  st = 'over'; setUI();
  const avg = played ? Math.round(accSum / played) : 0;
  const isBest = score > best && score > 0;
  if (isBest) { best = score; try { localStorage.setItem('shaperecall-best', best); } catch (e) {} }
  $('fs').textContent = score; $('fp').textContent = passed; $('fa').textContent = avg + '%';
  $('bestO').textContent = isBest ? 'New best score!' : `Best: ${best}`;
  $('over').hidden = false; beep(160, .4, 'sawtooth', .1);
  ev('game_over', { game: 'recall', score, rounds: round, passed, avg_accuracy: avg, new_best: isBest ? 1 : 0 });
}

/* input */
cv.addEventListener('pointerdown', e => {
  if (st !== 'draw' || paused) return;
  const g = geo(); if (e.clientX < g.x || e.clientX > g.x + g.C || e.clientY < g.y || e.clientY > g.y + g.C) return;
  e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = [toT(e)]; ink.push(drawing); setUI();
});
cv.addEventListener('pointermove', e => {
  if (!drawing || paused) return;
  for (const p of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) if (drawing.length < 3000) drawing.push(toT(p));
});
const up = () => { if (!drawing) return; drawing = null; setUI(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
$('clear').onclick = () => { if (st !== 'draw') return; ink = []; drawing = null; setUI(); };
$('done').onclick = finishDraw;
$('next').onclick = next;
addEventListener('keydown', e => { if (e.key !== 'Enter' || paused) return; if (st === 'draw' && ink.some(s => s.length > 1)) finishDraw(); else if (st === 'result') next(); });

/* loop */
let last = performance.now();
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); render(); requestAnimationFrame(frame); }
function update(dt) {
  for (const f of fx) { f.life -= dt; f.y -= 30 * dt; } fx = fx.filter(f => f.life > 0);
  if (paused) return;
  ph += dt;
  if (st === 'show' && ph >= memT) { st = 'flip'; ph = 0; beep(330, .06); }
  else if (st === 'flip' && ph >= FLIP) { st = 'draw'; ph = 0; setUI(); }
  else if (st === 'draw' && ph >= drawT) finishDraw();
  else if (st === 'reveal' && ph >= FLIP) { st = 'result'; ph = 0; showVerdict(); }
}

/* render */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function strokePath(g, strokes) { for (const s of strokes) { ctx.beginPath(); s.forEach((p, i) => { const q = sx(g, p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); } }

function drawCard(front, scaleX, outline) {
  const g = geo(), C = g.C;
  ctx.save(); ctx.translate(g.x + C / 2, g.y + C / 2); ctx.scale(Math.max(.001, scaleX), 1); ctx.translate(-g.x - C / 2, -g.y - C / 2);
  ctx.fillStyle = col.card; rr(g.x, g.y, C, C, 6); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = outline; ctx.shadowColor = outline; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.fillStyle = outline; ctx.save(); rr(g.x, g.y, C, C, 6); ctx.clip(); ctx.fillRect(g.x, g.y, C, 6); ctx.restore();
  if (front && card) {
    ctx.lineWidth = Math.max(3, C * .017); ctx.lineCap = ctx.lineJoin = 'round';
    card.parts.forEach((pt, i) => { ctx.strokeStyle = partCol(i); strokePath(g, pt.strokes); });
  } else if (!front) {
    ctx.strokeStyle = col.grid; ctx.lineWidth = 1.5; ctx.setLineDash([4, 8]);
    ctx.beginPath(); ctx.moveTo(g.x + C / 2, g.y + 18); ctx.lineTo(g.x + C / 2, g.y + C - 12); ctx.moveTo(g.x + 12, g.y + C / 2); ctx.lineTo(g.x + C - 12, g.y + C / 2); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}
function bar(frac, color, pulse) {
  const g = geo(), y = g.y - 16;
  ctx.fillStyle = col.grid; rr(g.x, y, g.C, 8, 4); ctx.fill();
  if (frac > 0) { ctx.fillStyle = color; ctx.globalAlpha = pulse ? .55 + .45 * Math.sin(performance.now() / 70) : 1; rr(g.x, y, g.C * Math.min(1, frac), 8, 4); ctx.fill(); ctx.globalAlpha = 1; }
}
function label(txt, sub) {
  const g = geo(); ctx.textAlign = 'center'; ctx.fillStyle = col.ink; ctx.font = '24px "Audiowide",sans-serif'; ctx.fillText(txt, W / 2, g.y - 32);
  if (sub) { ctx.fillStyle = col.soft; ctx.font = '500 17px "Rajdhani",sans-serif'; ctx.fillText(sub, W / 2, g.y + g.C + 28); }
}
function mark(g, cell, ok) {
  const [cx, cy, S] = cell, p = sx(g, [cx + S - 2, cy + 2]), r = 10;
  ctx.fillStyle = ok ? col.sun : col.red; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.283); ctx.fill();
  ctx.strokeStyle = col.bg; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
  if (ok) { ctx.moveTo(p[0] - 4.5, p[1]); ctx.lineTo(p[0] - 1, p[1] + 3.5); ctx.lineTo(p[0] + 5, p[1] - 3.5); }
  else { ctx.moveTo(p[0] - 4, p[1] - 4); ctx.lineTo(p[0] + 4, p[1] + 4); ctx.moveTo(p[0] + 4, p[1] - 4); ctx.lineTo(p[0] - 4, p[1] + 4); }
  ctx.stroke();
}
function render() {
  ctx.clearRect(0, 0, W, H);
  if (st === 'menu' || st === 'over' || !card) return;
  const g = geo();
  if (st === 'show') {
    drawCard(true, 1, col.blue); bar(1 - ph / memT, col.sun, memT - ph < 1);
    label('Memorise', `Round ${round} · ${card.keys.length} ${card.keys.length > 1 ? 'shapes' : 'shape'}`);
  } else if (st === 'flip' || st === 'reveal') {
    const p = Math.min(1, ph / FLIP), front = st === 'flip' ? p < .5 : p >= .5;
    drawCard(front, Math.abs(Math.cos(Math.PI * p)), front && st === 'reveal' ? (res.pass ? col.sun : col.red) : col.blue);
    label(st === 'flip' ? 'Draw it' : verdictWord(res));
  } else if (st === 'draw') {
    drawCard(false, 1, col.blue); const frac = 1 - ph / drawT; bar(frac, col.red, drawT - ph < 2);
    label('Draw it', `${card.keys.length > 1 ? 'Draw all ' + card.keys.length + ' shapes' : 'Draw the shape'} · ${Math.ceil(drawT - ph)}s`);
    ctx.save(); rr(g.x, g.y, g.C, g.C, 6); ctx.clip(); ctx.strokeStyle = col.ink; ctx.lineWidth = Math.max(5, g.C * .02); ctx.lineCap = ctx.lineJoin = 'round'; strokePath(g, ink.filter(s => s.length > 1)); ctx.restore();
  } else if (st === 'result') {
    drawCard(true, 1, res.pass ? col.sun : col.red); bar(0, col.sun);
    label(verdictWord(res), 'Your drawing is laid over the card');
    ctx.save(); rr(g.x, g.y, g.C, g.C, 6); ctx.clip(); ctx.strokeStyle = col.ink; ctx.globalAlpha = .9; ctx.lineWidth = Math.max(4, g.C * .015); ctx.lineCap = ctx.lineJoin = 'round';
    res.parts.forEach(p => strokePath(g, p.fitted || [])); ctx.restore(); ctx.globalAlpha = 1;
    card.parts.forEach((pt, i) => mark(g, pt.cell, res.parts[i].pass));
  }
  for (const f of fx) { ctx.globalAlpha = Math.max(0, Math.min(1, f.life / .4)); ctx.fillStyle = f.c; ctx.font = '22px "Audiowide",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.s, f.x, f.y); ctx.globalAlpha = 1; }
}
requestAnimationFrame(frame);

/* pause + buttons */
const pause = () => { if (!['show', 'flip', 'draw', 'reveal'].includes(st) || paused) return; paused = true; drawing = null; $('paused').hidden = false; ev('game_pause', { game: 'recall', round }); };
$('pause').onclick = pause;
$('resume').onclick = () => { paused = false; $('paused').hidden = true; last = performance.now(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('play').onclick = start; $('again').onclick = start;
$('bestM').textContent = best ? `Best: ${best}` : 'Tip: shapes only need to be roughly right';
document.querySelectorAll('.badge a.bimg').forEach(a => a.addEventListener('click', () => ev('badge_click', { game: 'recall' })));
hud(); setUI();
})();
