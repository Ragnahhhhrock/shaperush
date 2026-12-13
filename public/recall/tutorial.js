/* Home-screen how-to-play loop: card shows a star, flips blank, a pencil redraws it, red tick.
   RecallTutorial.play() / stop(). Runs only while the menu is showing. */
(() => {
'use strict';
const cv = document.getElementById('tut'); if (!cv) return;
const steps = [...document.querySelectorAll('#steps li')];
const ctx = cv.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = 300, H = 190, C = 128, CX = 178, CY = 104, TILT = -0.0262;
const INK = '#23211d', CARD = '#fffef8', SOFT = '#5c5648', BLUE = '#2748b8', RED = '#c92f26', SUN = '#ffd84d', PINK = '#ff8fb8', RULE = 'rgba(70,120,190,.3)', PENCIL = '#2f2f33';
// timeline in seconds
const T = { show: 2.4, flip1: .45, draw: 2.6, flip2: .45, mark: 2.2 }, LOOP = Object.values(T).reduce((a, b) => a + b, 0);

function sizeCanvas() { const d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
sizeCanvas();

// the star, in card pixels relative to the card centre (template 0..100 mapped with the game's 6% padding)
const pt = p => [C * (.06 + .88 * p[0] / 100) - C / 2, C * (.06 + .88 * p[1] / 100) - C / 2];
const raw = (window.RecallJudge ? window.RecallJudge.SHAPES.star.s[0] : [[50, 8], [77, 91], [6, 40], [94, 40], [23, 91], [50, 8]]).map(pt);
function dense(pts, n) { // evenly spaced points so the pencil moves at a steady speed
  const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
  const out = []; for (let k = 0; k <= n; k++) { let d = L * k / n, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } const f = seg[i] ? d / seg[i] : 0; out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]); }
  return out;
}
const marker = dense(raw, 160).map((p, i) => [p[0] + .7 * Math.sin(i * .21), p[1] + .7 * Math.cos(i * .17)]);
// the "player" version: a bit off, slightly rotated and shaky, like a real attempt
const drawn = dense(raw, 160).map((p, i) => { const a = .05, c = Math.cos(a), s = Math.sin(a); return [(p[0] * c - p[1] * s) * .94 + 3 + 1.6 * Math.sin(i * .37), (p[0] * s + p[1] * c) * .94 + 2 + 1.6 * Math.cos(i * .29)]; });

function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function line(pts, n, color, w, alpha) { if (n < 2) return; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = alpha || 1; ctx.beginPath(); for (let i = 0; i < n; i++) i ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1]); ctx.stroke(); ctx.globalAlpha = 1; }

function paper(front, label) {
  ctx.save(); ctx.shadowColor = 'rgba(60,40,10,.28)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4; ctx.fillStyle = CARD; rr(-C / 2, -C / 2, C, C, 3); ctx.fill(); ctx.restore();
  ctx.save(); rr(-C / 2, -C / 2, C, C, 3); ctx.clip();
  if (front) { ctx.strokeStyle = RULE; ctx.lineWidth = 1; for (let y = -C / 2 + 34; y < C / 2; y += 13) { ctx.beginPath(); ctx.moveTo(-C / 2, y); ctx.lineTo(C / 2, y); ctx.stroke(); } }
  else { ctx.fillStyle = RULE; for (let y = -C / 2 + 6; y < C / 2; y += 11) for (let x = -C / 2 + 6; x < C / 2; x += 11) { ctx.beginPath(); ctx.arc(x, y, .8, 0, 6.283); ctx.fill(); } }
  ctx.fillStyle = RED; ctx.globalAlpha = .7; ctx.fillRect(-C / 2, -C / 2 + 18, C, 1.5); ctx.globalAlpha = 1; ctx.restore();
  ctx.fillStyle = SOFT; ctx.font = '11px "Patrick Hand",cursive'; ctx.textAlign = 'left'; ctx.fillText(label, -C / 2 + 7, -C / 2 + 13);
}
function pencilTip(x, y) { // a little pencil leaning on the drawing point
  ctx.save(); ctx.translate(x, y); ctx.rotate(.45);
  ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, -9); ctx.lineTo(5, -42); ctx.lineTo(-5, -42); ctx.lineTo(-5, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4d9b0'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, -9); ctx.lineTo(-5, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1.8, -3.3); ctx.lineTo(-1.8, -3.3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PINK; ctx.fillRect(-5, -48, 10, 6); ctx.strokeRect(-5, -48, 10, 6);
  ctx.restore();
}
function tick(p) { // red-pen tick drawn on over p 0..1
  const pts = [[C * .26, -C * .36], [C * .32, -C * .28], [C * .44, -C * .45]];
  const L1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), L2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
  const d = p * (L1 + L2); ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(...pts[0]);
  if (d <= L1) ctx.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * d / L1, pts[0][1] + (pts[1][1] - pts[0][1]) * d / L1);
  else { ctx.lineTo(...pts[1]); const f = (d - L1) / L2; ctx.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * f, pts[1][1] + (pts[2][1] - pts[1][1]) * f); }
  ctx.stroke();
}
function bar(frac, color) {
  const x = CX - C / 2, y = 14, w = C, h = 9;
  ctx.fillStyle = CARD; rr(x, y, w, h, 5); ctx.fill();
  if (frac > 0) { ctx.save(); rr(x, y, w, h, 5); ctx.clip(); ctx.fillStyle = color; ctx.fillRect(x, y, w * frac, h); ctx.restore(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 2; rr(x, y, w, h, 5); ctx.stroke();
}
function caption(txt, color) { ctx.fillStyle = color || INK; ctx.font = '700 23px "Caveat",cursive'; ctx.textAlign = 'right'; ctx.fillText(txt, CX - C / 2 - 8, CY + 6); }

function frame(t) {
  ctx.clearRect(0, 0, W, H);
  let ph = t, stage = 0;
  const order = ['show', 'flip1', 'draw', 'flip2', 'mark'];
  for (; stage < order.length && ph >= T[order[stage]]; stage++) ph -= T[order[stage]];
  stage = Math.min(stage, 4); const name = order[stage], p = Math.min(1, ph / T[name]);
  let flip = 0, front = true;
  if (name === 'flip1') { flip = p; front = p < .5; } else if (name === 'draw') front = false; else if (name === 'flip2') { flip = p; front = p >= .5; }
  steps.forEach((li, i) => li.classList.toggle('on', i === (name === 'show' ? 0 : name === 'mark' || (name === 'flip2' && p > .5) ? 2 : 1)));

  // shadow
  const s = Math.sin(Math.PI * flip);
  ctx.save(); ctx.translate(CX, CY + C / 2 + 8); ctx.scale(1, .09); const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, C * .55); gr.addColorStop(0, `rgba(59,47,20,${.35 - .15 * s})`); gr.addColorStop(1, 'rgba(59,47,20,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, C * .55, 0, 6.283); ctx.fill(); ctx.restore();

  ctx.save(); ctx.translate(CX, CY - 12 * s); ctx.rotate(TILT + .04 * s);
  const k = 1 + .06 * s; ctx.scale(k, k * Math.max(.001, Math.abs(Math.cos(Math.PI * flip))));
  paper(front, front ? 'No. 1 · 1 shape' : 'Your turn');
  if (front) line(marker, marker.length, BLUE, 4.5);
  if (name === 'draw') { const n = Math.floor(Math.min(1, ph / (T.draw * .8)) * drawn.length); line(drawn, n, PENCIL, 2.4, .9); }
  if (name === 'flip2' && front || name === 'mark') line(drawn, drawn.length, PENCIL, 2.4, .9);
  if (name === 'mark') tick(Math.min(1, ph / .35));
  if (name === 'draw') { const n = Math.min(drawn.length - 1, Math.floor(Math.min(1, ph / (T.draw * .8)) * drawn.length)); pencilTip(...drawn[n]); }
  ctx.restore();

  if (name === 'show') { bar(1 - p, SUN); caption('Memorise!'); }
  else if (name === 'draw') { bar(1 - p, PINK); caption('Draw it'); }
  else if (name === 'mark') { bar(0, SUN); caption('Spot on!', RED); }
  else bar(0, SUN);
}

let raf = 0, t0 = 0;
function loop(now) { frame(((now - t0) / 1000) % LOOP); raf = requestAnimationFrame(loop); }
window.RecallTutorial = {
  play() {
    if (raf) return;
    if (reduce) { frame(LOOP - .3); return; }
    t0 = performance.now(); raf = requestAnimationFrame(loop);
  },
  stop() { cancelAnimationFrame(raf); raf = 0; },
};
// redraw once the handwriting fonts arrive so the captions aren't in a fallback face
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (reduce) frame(LOOP - .3); });
})();
