// Monte Carlo of a bot player against the card generator, to tune how long a run lasts.
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const TIER = { circle: 1, line: 1, triangle: 1, square: 1, star: 2, heart: 2, zigzag: 2, wave: 2, plus: 3, cross: 3, arrow: 3, bolt: 3 };
const KEYS = Object.keys(TIER);
const tierFor = (lv) => (lv >= 5 ? 3 : lv >= 3 ? 2 : 1);
const poolFor = (lv) => KEYS.filter((k) => TIER[k] <= tierFor(lv));
const GAPB = [4, 3, 3, 2.5, 2.5, 2, 2, 2, 1.5];
const OLD = {
  L: 20,
  bpm: (lv) => Math.min(150, 96 + (lv - 1) * 6),
  fall: (lv) => Math.max(2.9, Math.max(6, 12 - lv) * 60 / Math.min(150, 96 + (lv - 1) * 6)),
  gap: (lv) => 60 / Math.min(150, 96 + (lv - 1) * 6) * GAPB[Math.min(lv - 1, GAPB.length - 1)],
};
function gen(seed, P) {
  const r = rng(seed); let nt = 0.8; const last = [-9, -9, -9];
  const lvAt = (t) => 1 + Math.floor(t / P.L);
  return (gt) => {
    const out = [];
    while (nt <= gt) {
      const lv = lvAt(nt), breather = (nt % P.L) >= P.L - 3, u = r();
      const n = P.n ? (breather ? 1 : P.n(lv, u)) : lv >= 7 ? (u < 0.2 ? 3 : u < 0.5 ? 2 : 1) : lv >= 4 ? (u < 0.25 ? 2 : 1) : 1;
      const pool = poolFor(lv);
      for (let i = 0; i < n; i++) {
        const k = pool[Math.floor(r() * pool.length)];
        const free = [0, 1, 2].filter((l) => last[l] <= nt - 1.3), pickLane = r(); r(); r();
        if (free.length) { const lane = free[Math.floor(pickLane * free.length)]; last[lane] = nt; out.push({ t: nt, k, lane }); }
      }
      nt += P.gap(lv) * (breather ? 1.8 : 1);
    }
    return out;
  };
}
// skill: multiplier on draw time. times in seconds for tier 1/2/3
function play(seed, P, skill, rnd) {
  const g = gen(seed, P); let cards = [], lives = 3, gt = 0, busyUntil = 0, target = null;
  const ratio = 0.816, dt = 0.05; // time-to-line = ratio * fallTime
  const base = { 1: 1.1, 2: 1.5, 3: 1.9 }, err = { 1: 0.08, 2: 0.12, 3: 0.18 };
  while (lives > 0 && gt < 900) {
    gt += dt; const lv = 1 + Math.floor(gt / P.L);
    for (const e of g(gt)) cards.push({ ...e, born: gt });
    const ft = P.fall(lv) * ratio;
    // misses: card's age exceeds time-to-line (speed is per level at that moment; approximate with level at spawn)
    for (const c of cards) { const f = P.fall(1 + Math.floor(c.born / P.L)) * ratio; if (!c.dead && gt - c.born >= f) { c.dead = 1; lives--; if (c === target) target = null; } }
    cards = cards.filter((c) => !c.dead);
    if (gt >= busyUntil) {
      if (target) { cards = cards.filter((c) => c !== target); target = null; }
      if (cards.length) { // lowest card = oldest
        const c = cards.reduce((a, b) => (a.born < b.born ? a : b));
        let t = 0; do { t += (base[TIER[c.k]] * skill * (0.85 + rnd() * 0.3)) + 0.28 + 0.3 * skill; } while (rnd() < err[TIER[c.k]]);
        busyUntil = gt + t; target = c;
      }
    }
    // the card being drawn is cleared when busy ends; if it dies first the miss branch handled it
  }
  return gt;
}
function sim(P, label) {
  const row = [];
  for (const [name, sk] of [['casual', 1.35], ['average', 1.0], ['good', 0.8], ['expert', 0.65]]) {
    const ts = [], R = rng(12345);
    for (let i = 0; i < 400; i++) ts.push(play((R() * 2 ** 32) >>> 0, P, sk, R));
    ts.sort((a, b) => a - b); const q = (p) => ts[Math.floor(p * (ts.length - 1))];
    row.push(`${name} p25=${q(0.25).toFixed(0)} med=${q(0.5).toFixed(0)} p75=${q(0.75).toFixed(0)}`);
  }
  console.log(label.padEnd(10), row.join(' | '));
}
module.exports = { sim, OLD };
if (require.main === module) sim(OLD, 'old');
