/* Shape Recall: shape library, card builder and judge. Works in browser and Node. */
(function (root) {
'use strict';

const ring = (n, r = 45) => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
const ellipse = (rx, ry, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [50 + rx * Math.cos(a), 50 + ry * Math.sin(a)]; });
const star = () => Array.from({ length: 6 }, (_, k) => { const a = -Math.PI / 2 + k * 4 * Math.PI / 5; return [50 + 46 * Math.cos(a), 54 + 46 * Math.sin(a)]; });
const heart = () => Array.from({ length: 41 }, (_, i) => { const t = i / 40 * 2 * Math.PI; return [50 + 2.7 * 16 * Math.sin(t) ** 3, 46 - 2.7 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
const wave = () => Array.from({ length: 41 }, (_, i) => { const f = i / 40; return [5 + 90 * f, 50 - 22 * Math.sin(f * 4 * Math.PI)]; });
const spiral = () => Array.from({ length: 61 }, (_, i) => { const t = i / 60, a = t * 4 * Math.PI, r = 4 + 41 * t; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
const moon = () => { const o = Array.from({ length: 21 }, (_, i) => { const f = -Math.PI / 2 + i / 20 * Math.PI; return [50 - 42 * Math.cos(f), 50 + 44 * Math.sin(f)]; }); const n = Array.from({ length: 21 }, (_, i) => { const f = Math.PI / 2 - i / 20 * Math.PI; return [50 + 14 * Math.cos(f), 50 + 44 * Math.sin(f)]; }); return o.concat(n, [o[0]]); };

const SHAPES = {
  circle:   { tier: 1, name: 'Circle',   s: [ring(40)] },
  line:     { tier: 1, name: 'Line',     s: [[[6, 50], [94, 50]]] },
  triangle: { tier: 1, name: 'Triangle', s: [[[50, 8], [93, 88], [7, 88], [50, 8]]] },
  square:   { tier: 1, name: 'Square',   s: [[[12, 12], [88, 12], [88, 88], [12, 88], [12, 12]]] },
  star:     { tier: 2, name: 'Star',     s: [star()] },
  heart:    { tier: 2, name: 'Heart',    s: [heart()] },
  zigzag:   { tier: 2, name: 'Zigzag',   s: [[[5, 30], [27, 72], [50, 30], [73, 72], [95, 30]]] },
  wave:     { tier: 2, name: 'Wave',     s: [wave()] },
  diamond:  { tier: 2, name: 'Diamond',  s: [[[50, 6], [92, 50], [50, 94], [8, 50], [50, 6]]] },
  house:    { tier: 2, name: 'House',    s: [[[12, 92], [12, 46], [50, 8], [88, 46], [88, 92], [12, 92]]] },
  oval:     { tier: 2, name: 'Oval',     s: [ellipse(45, 24)] },
  plus:     { tier: 3, name: 'Plus',     s: [[[50, 8], [50, 92]], [[8, 50], [92, 50]]] },
  cross:    { tier: 3, name: 'Cross',    s: [[[14, 14], [86, 86]], [[86, 14], [14, 86]]] },
  arrow:    { tier: 3, name: 'Arrow',    s: [[[8, 50], [92, 50]], [[64, 22], [92, 50], [64, 78]]] },
  bolt:     { tier: 3, name: 'Bolt',     s: [[[62, 5], [30, 55], [64, 47], [36, 95]]] },
  spiral:   { tier: 3, name: 'Spiral',   s: [spiral()] },
  moon:     { tier: 3, name: 'Moon',     s: [moon()] },
  hexagon:  { tier: 3, name: 'Hexagon',  s: [ring(6)] },
};

/* Layouts in 0..100 card space. Each cell is a square: x, y, size. */
const LAYOUTS = {
  1: [[[15, 15, 70]]],
  2: [[[5, 29, 43], [52, 29, 43]], [[28, 4, 44], [28, 52, 44]]],
  3: [[[2, 35, 30], [35, 35, 30], [68, 35, 30]], [[30, 4, 40], [6, 52, 40], [54, 52, 40]]],
};

function place(key, cell) {
  const [cx, cy, S] = cell;
  return SHAPES[key].s.map(st => st.map(p => [cx + p[0] / 100 * S, cy + p[1] / 100 * S]));
}

/* keys: shape keys in order. Returns { keys, parts:[{key, strokes}], strokes:[all strokes] } */
function buildCard(keys, layoutPick = 0) {
  const sets = LAYOUTS[keys.length];
  const cells = sets[layoutPick % sets.length];
  const parts = keys.map((key, i) => ({ key, cell: cells[i], strokes: place(key, cells[i]) }));
  return { keys, parts, strokes: parts.flatMap(p => p.strokes) };
}

/* ---- judge ---- */
const M = 64;

function strokeLen(s) { let L = 0; for (let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return L; }

/* Exactly M evenly spaced points across all strokes (no joins between strokes). */
function dense(strokes) {
  const ss = strokes.filter(s => s.length > 1 && strokeLen(s) > 0);
  const total = ss.reduce((a, s) => a + strokeLen(s), 0);
  if (!(total > 0)) return [];
  const step = total / (M * 2), raw = [];
  for (const s of ss) {
    const cum = [0]; for (let i = 1; i < s.length; i++) cum.push(cum[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
    const L = cum[cum.length - 1], n = Math.max(2, Math.round(L / step) + 1);
    let j = 1;
    for (let k = 0; k < n; k++) {
      const d = k * L / (n - 1);
      while (j < cum.length - 1 && cum[j] < d) j++;
      const seg = cum[j] - cum[j - 1] || 1, t = (d - cum[j - 1]) / seg;
      raw.push([s[j - 1][0] + t * (s[j][0] - s[j - 1][0]), s[j - 1][1] + t * (s[j][1] - s[j - 1][1])]);
    }
  }
  return Array.from({ length: M }, (_, i) => raw[Math.min(raw.length - 1, Math.floor((i + .5) * raw.length / M))]);
}

function bbox(pts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return { x0, y0, x1, y1, sz: Math.max(x1 - x0, y1 - y0) || 1 }; }

function normalise(pts) {
  const b = bbox(pts); let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
  return pts.map(p => [(p[0] - cx) / b.sz, (p[1] - cy) / b.sz]);
}

/* Min-cost one-to-one matching (Hungarian). Returns the matched distances. */
function matchDistances(a, b) {
  const n = a.length, cost = a.map(p => b.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])));
  const u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const minv = Array(n + 1).fill(Infinity), used = Array(n + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]) { const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < delta) { delta = minv[j]; j1 = j; } }
      for (let j = 0; j <= n; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = []; for (let j = 1; j <= n; j++) out.push(cost[p[j] - 1][j - 1]); return out;
}

/* Distance between two stroke sets after each is scaled and centred on its own bounding box.
   Lower = closer. One-to-one matching punishes both wrong lines and missing parts. */
function distance(userStrokes, targetStrokes) {
  const ua = dense(userStrokes), ta = dense(targetStrokes);
  if (!ua.length || !ta.length) return 1;
  const m = matchDistances(normalise(ua), normalise(ta)).sort((x, y) => x - y);
  const mean = m.reduce((s, v) => s + v, 0) / m.length, p90 = m[Math.floor(m.length * 0.9)];
  return mean + W90 * p90;
}

const W90 = 0.5, D_PASS = 0.15, D_ZERO = 0.38; // tuned against simulated hand-drawn attempts
const toAcc = d => Math.round(100 * Math.max(0, Math.min(1, 1 - (d - 0.03) / (D_ZERO - 0.03))));

/* Scale and move the player's strokes onto a target (by bounding box) so the result screen shows what was compared. */
function fitTo(strokes, target) {
  const ub = bbox(strokes.flat()), tb = bbox(target.flat()), k = tb.sz / ub.sz;
  const ux = (ub.x0 + ub.x1) / 2, uy = (ub.y0 + ub.y1) / 2, tx = (tb.x0 + tb.x1) / 2, ty = (tb.y0 + tb.y1) / 2;
  return strokes.map(s => s.map(p => [tx + (p[0] - ux) * k, ty + (p[1] - uy) * k]));
}

const centre = pts => { const b = bbox(pts); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; };

/* Split the player's strokes between the card's shape slots. The drawing is first fitted to the card's
   outline, then each stroke goes to the nearest slot, so spacing can be loose but shapes must be right. */
function assign(userStrokes, card) {
  const all = userStrokes.flat(), ub = bbox(all), tb = bbox(card.strokes.flat());
  const k = tb.sz / ub.sz, ucx = (ub.x0 + ub.x1) / 2, ucy = (ub.y0 + ub.y1) / 2, tcx = (tb.x0 + tb.x1) / 2, tcy = (tb.y0 + tb.y1) / 2;
  const centres = card.parts.map(pt => centre(pt.strokes.flat()));
  const groups = card.parts.map(() => []);
  for (const s of userStrokes) {
    const c = centre(s), x = tcx + (c[0] - ucx) * k, y = tcy + (c[1] - ucy) * k;
    let bi = 0, bd = 1e9; centres.forEach((q, i) => { const d = Math.hypot(x - q[0], y - q[1]); if (d < bd) { bd = d; bi = i; } });
    groups[bi].push(s);
  }
  return groups;
}

/* Returns { acc, pass, parts:[{pass, acc}], empty }. Every shape on the card has to pass. */
function judge(userStrokes, card) {
  const used = userStrokes.filter(s => s.length > 1 && strokeLen(s) > 4);
  if (!used.length) return { empty: true, acc: 0, pass: false, parts: card.parts.map(() => ({ pass: false, acc: 0 })) };
  const groups = card.parts.length > 1 ? assign(used, card) : [used];
  const parts = card.parts.map((pt, i) => {
    if (!groups[i].length) return { pass: false, acc: 0, d: 1, fitted: [] };
    const d = distance(groups[i], pt.strokes);
    return { pass: d <= D_PASS, acc: toAcc(d), d, fitted: fitTo(groups[i], pt.strokes) };
  });
  const acc = Math.round(parts.reduce((s, p) => s + p.acc, 0) / parts.length);
  return { acc, pass: parts.every(p => p.pass), parts, d: Math.max(...parts.map(p => p.d)) };
}

const api = { SHAPES, LAYOUTS, buildCard, judge, distance, dense, normalise, D_PASS, D_ZERO, toAcc };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RecallJudge = api;
})(typeof window !== 'undefined' ? window : globalThis);
