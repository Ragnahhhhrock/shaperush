(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const ev = (n, p) => { try { window.gtag && gtag('event', n, p || {}); } catch (e) {} };
const cv = $('cv'), ctx = cv.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let W = 0, H = 0, DPR = 1, hudH = 56, col = {};
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const pad = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- dates ---------- */
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utcDay = () => new Date().toISOString().slice(0, 10);
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return localDay(d); };

/* ---------- seeded random ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ---------- save data ---------- */
const SAVE_KEY = 'shaperush-save-v1';
const defaults = () => ({
  best: 0, name: '', sparks: 0, streak: 0, bestStreak: 0, lastDay: '',
  totals: { games: 0, clears: 0, perfects: 0, byShape: {}, perfByShape: {}, maxCombo: 0, maxLevel: 0, dailies: 0, powers: 0 },
  missions: { day: '', list: [] }, ach: {}, daily: {},
  own: { theme: ['neon'], trail: ['classic'], skin: ['classic'] }, eq: { theme: 'neon', trail: 'classic', skin: 'classic' },
  muted: false, musicOff: false, lightsOff: false, group: '', installNudged: 0,
});
let S = defaults();
try {
  const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (raw && typeof raw === 'object') {
    const d = defaults();
    S = { ...d, ...raw, totals: { ...d.totals, ...(raw.totals || {}) }, own: { ...d.own, ...(raw.own || {}) }, eq: { ...d.eq, ...(raw.eq || {}) } };
  } else {
    S.best = +localStorage.getItem('shaperush-best') || 0;
    S.name = localStorage.getItem('shaperush-name') || '';
  }
} catch (e) {}
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} };

/* ---------- tiny DOM helper ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e[k] = attrs[k]; else e.setAttribute(k, attrs[k]); }
  for (const c of kids) if (c != null) e.append(c);
  return e;
}

/* ---------- colours + themes ---------- */
const THEMES = {
  neon:   { name: 'Neon rhythm', cost: 0,   v: { bg: '#0b0618', card: '#150c2e', grid: '#2a1a55', ink: '#f4f0ff', soft: '#a79bd1', red: '#ff3ea5', blue: '#2ef2ff', sun: '#c6ff3d', ok: '#7dffb2' } },
  sunset: { name: 'Sunset',      cost: 300, v: { bg: '#180a10', card: '#2a1220', grid: '#5a2238', ink: '#fff3ea', soft: '#d8a79b', red: '#ff7a3d', blue: '#ffd23d', sun: '#ff3e6c', ok: '#ffe9a3' } },
  ice:    { name: 'Ice',         cost: 500, v: { bg: '#06121e', card: '#0c2236', grid: '#1b3f5c', ink: '#eaf6ff', soft: '#8fb4d1', red: '#5aa9ff', blue: '#9ff0ff', sun: '#ffffff', ok: '#b6ffe4' } },
  matrix: { name: 'Matrix',      cost: 800, v: { bg: '#020a04', card: '#07160a', grid: '#12401c', ink: '#d8ffe0', soft: '#6fbf80', red: '#00ff6a', blue: '#7dffb2', sun: '#e8ff3d', ok: '#ffffff' } },
};
const TRAILS = { classic: { name: 'Classic', cost: 0 }, rainbow: { name: 'Rainbow', cost: 300 }, sparkle: { name: 'Sparkle', cost: 500 }, comet: { name: 'Comet', cost: 700 } };
const SKINS = { classic: { name: 'Solid', cost: 0 }, glass: { name: 'Glass', cost: 400 }, pixel: { name: 'Pixel', cost: 600 } };
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
function readCols() { for (const k of ['bg', 'ink', 'card', 'soft', 'red', 'blue', 'sun', 'ok', 'grid', 'gold']) { probe.style.color = `var(--${k})`; col[k] = getComputedStyle(probe).color; } }
function applyTheme() {
  const t = THEMES[S.eq.theme] || THEMES.neon;
  for (const k in t.v) document.documentElement.style.setProperty('--' + k, t.v[k]);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t.v.bg;
  readCols();
}
function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  hudH = $('hud').hidden ? 56 : $('hud').offsetHeight || 56;
}
addEventListener('resize', resize);

/* ---------- shapes (0..100 boxes) ---------- */
const ringPts = (n, r = 45) => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
const starPts = () => Array.from({ length: 6 }, (_, k) => { const a = -Math.PI / 2 + k * 4 * Math.PI / 5; return [50 + 46 * Math.cos(a), 54 + 46 * Math.sin(a)]; });
const heartPts = () => Array.from({ length: 41 }, (_, i) => { const t = i / 40 * 2 * Math.PI; return [50 + 2.7 * 16 * Math.sin(t) ** 3, 46 - 2.7 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
const wavePts = () => Array.from({ length: 41 }, (_, i) => { const f = i / 40; return [5 + 90 * f, 50 - 22 * Math.sin(f * 4 * Math.PI)]; });
const SHAPES = {
  circle: { tier: 1, name: 'Circle', c: 'red', s: [ringPts(40)] },
  line: { tier: 1, name: 'Line', c: 'blue', s: [[[6, 50], [94, 50]]] },
  triangle: { tier: 1, name: 'Triangle', c: 'sun', s: [[[50, 8], [93, 88], [7, 88], [50, 8]]] },
  square: { tier: 1, name: 'Square', c: 'blue', s: [[[12, 12], [88, 12], [88, 88], [12, 88], [12, 12]]] },
  star: { tier: 2, name: 'Star', c: 'sun', s: [starPts()] },
  heart: { tier: 2, name: 'Heart', c: 'red', s: [heartPts()] },
  zigzag: { tier: 2, name: 'Zigzag', c: 'blue', s: [[[5, 30], [27, 72], [50, 30], [73, 72], [95, 30]]] },
  wave: { tier: 2, name: 'Wave', c: 'sun', s: [wavePts()] },
  plus: { tier: 3, name: 'Plus', c: 'red', s: [[[50, 8], [50, 92]], [[8, 50], [92, 50]]] },
  cross: { tier: 3, name: 'Cross', c: 'blue', s: [[[14, 14], [86, 86]], [[86, 14], [14, 86]]] },
  arrow: { tier: 3, name: 'Arrow', c: 'sun', s: [[[8, 50], [92, 50]], [[64, 22], [92, 50], [64, 78]]] },
  bolt: { tier: 3, name: 'Bolt', c: 'red', s: [[[62, 5], [30, 55], [64, 47], [36, 95]]] },
};
const SHAPE_KEYS = Object.keys(SHAPES);
const tierFor = (lv) => (lv >= 5 ? 3 : lv >= 3 ? 2 : 1);
const poolFor = (lv) => SHAPE_KEYS.filter((k) => SHAPES[k].tier <= tierFor(lv));
const weekIdx = () => Math.floor(Date.now() / 86400000 / 7);
const weeklyShape = () => SHAPE_KEYS[weekIdx() % SHAPE_KEYS.length];

/* ---------- $P point-cloud recogniser ---------- */
const N = 32, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function resample(pts) {
  let L = 0; for (let i = 1; i < pts.length; i++) if (pts[i].id === pts[i - 1].id) L += dist(pts[i - 1], pts[i]);
  const I = L / (N - 1), out = [{ ...pts[0] }]; if (!(I > 0)) { while (out.length < N) out.push({ ...pts[0] }); return out; }
  let D = 0; pts = pts.slice();
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].id !== pts[i - 1].id) continue; const d = dist(pts[i - 1], pts[i]);
    if (D + d >= I) { const t = (I - D) / d, q = { x: pts[i - 1].x + t * (pts[i].x - pts[i - 1].x), y: pts[i - 1].y + t * (pts[i].y - pts[i - 1].y), id: pts[i].id }; out.push(q); pts.splice(i, 0, q); D = 0; } else D += d;
  }
  while (out.length < N) out.push({ ...pts[pts.length - 1] }); return out.slice(0, N);
}
function norm(strokes) {
  let pts = []; strokes.forEach((s, id) => s.forEach((p) => pts.push({ x: p[0], y: p[1], id }))); pts = resample(pts);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const sz = Math.max(x1 - x0, y1 - y0) || 1; let cx = 0, cy = 0; for (const p of pts) { p.x = (p.x - x0) / sz; p.y = (p.y - y0) / sz; cx += p.x; cy += p.y; }
  cx /= N; cy /= N; for (const p of pts) { p.x -= cx; p.y -= cy; } return pts;
}
function cloudDist(a, b, start) {
  const m = new Array(N).fill(false); let sum = 0, i = start;
  do { let mi = -1, md = 1e9; for (let j = 0; j < N; j++) if (!m[j]) { const d = dist(a[i], b[j]); if (d < md) { md = d; mi = j; } } m[mi] = true; sum += (1 - ((i - start + N) % N) / N) * md; i = (i + 1) % N; } while (i !== start);
  return sum;
}
function match(a, b) { const step = Math.floor(Math.pow(N, 0.5)); let mn = 1e9; for (let i = 0; i < N; i += step) mn = Math.min(mn, cloudDist(a, b, i), cloudDist(b, a, i)); return mn; }
const TPL = {}; for (const k in SHAPES) TPL[k] = norm(SHAPES[k].s);
const THRESH = 3.0;

/* ---------- audio: sfx + rhythm track ---------- */
let ac = null, master = null;
const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const hz = (semi) => 440 * Math.pow(2, semi / 12);
function initAudio() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = S.muted ? 0 : 1; master.connect(ac.destination);
    } catch (e) { ac = null; }
  } else if (ac.state === 'suspended') ac.resume();
}
function tone(f, d = 0.08, type = 'triangle', v = 0.12, when = 0, bus = null, slideTo = 0) {
  if (!ac) return;
  try {
    const t0 = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + d);
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
    o.connect(g).connect(bus || master); o.start(t0); o.stop(t0 + d + 0.02);
  } catch (e) {}
}
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const bpmFor = (lv, zen) => (zen ? 84 : Math.min(150, 96 + (lv - 1) * 6));
/* ---------- music: the Shape Rush anthem, looped, plus its light map ---------- */
const TRACK = '/shape-rush-anthem.mp3', LAT = 0.06; // LAT: audio output latency, so lights land with what you hear
let LM = null, lmBusy = false; // light map: bpm, beat phase, kick/snare/hat onsets, 30 fps band envelopes
function loadMap() {
  if (LM || lmBusy) return; lmBusy = true;
  fetch('/lightmap.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.env) LM = j; }).catch(() => {}).finally(() => { lmBusy = false; });
}
const music = {
  el: null, on: false, held: false, mode: 'audio', t0: 0, lastCT: -1, lastWall: 0, lastT: 0, fadeTimer: 0,
  init() {
    if (this.el) return;
    const a = new Audio(); a.src = TRACK; a.loop = true; a.preload = 'none'; a.volume = 0.8; a.muted = !!S.musicOff;
    a.setAttribute('playsinline', ''); this.el = a;
  },
  warm() { this.init(); if (this.el.preload === 'none') { this.el.preload = 'auto'; try { this.el.load(); } catch (e) {} } loadMap(); },
  mute(off) { if (this.el) this.el.muted = !!off; },
  play() {
    const a = this.el; if (!a) return;
    try { const p = a.play(); if (p && p.catch) p.catch(() => { if (this.on && this.mode === 'audio') { this.mode = 'clock'; this.t0 = performance.now() - this.lastT * 1000; } }); } catch (e) { this.mode = 'clock'; }
  },
  start() {
    this.init(); loadMap(); clearInterval(this.fadeTimer);
    const a = this.el; a.muted = !!S.musicOff; a.volume = 0.8;
    try { a.currentTime = 0; } catch (e) {}
    this.on = true; this.held = false; this.mode = 'audio'; this.lastCT = -1; this.lastT = 0; this.t0 = performance.now();
    lights.reset(); this.play();
  },
  pause() { if (!this.on) return; this.held = true; if (this.el) this.el.pause(); },
  resume() { if (!this.on) return; this.held = false; if (this.mode === 'clock') this.t0 = performance.now() - this.lastT * 1000; this.play(); },
  stop() {
    if (!this.on) return; this.on = false; this.held = false; const a = this.el; if (!a) return;
    clearInterval(this.fadeTimer); let v = a.volume;
    this.fadeTimer = setInterval(() => { v -= 0.1; if (v <= 0.02 || a.paused) { clearInterval(this.fadeTimer); a.pause(); a.volume = 0.8; } else a.volume = v; }, 60);
  },
  // seconds into the track as it is heard right now (-1 when nothing is playing)
  time(now) {
    if (!this.on) return -1;
    const dur = (this.el && isFinite(this.el.duration) && this.el.duration) || (LM && LM.dur) || 225;
    let t;
    if (this.held) return this.lastT;
    if (this.mode === 'clock') t = (now - this.t0) / 1000 - LAT;
    else {
      const a = this.el; if (a.paused || a.readyState < 2) return this.lastT;
      const ct = a.currentTime; if (ct !== this.lastCT) { this.lastCT = ct; this.lastWall = now; }
      t = ct + Math.min(0.12, (now - this.lastWall) / 1000) - LAT;
    }
    t = ((t % dur) + dur) % dur; this.lastT = t; return t;
  },
};

/* ---------- light show: strobes, beat pulses and neon lasers driven by the light map ---------- */
const TAU = Math.PI * 2;
const lights = {
  ik: 0, is: 0, ih: 0, beat: -9, last: -1, strobe: 0, strobeCol: '#ffffff', lastStrobe: -9, bolts: [], fan: 0, kickE: 0, snareE: 0, showT: 0, showK: 0, e: { low: 0, mid: 0, high: 0, sec: 0 }, tt: 0,
  reset() { this.ik = this.is = this.ih = 0; this.beat = -9; this.last = -1; this.strobe = 0; this.bolts = []; this.lastStrobe = -9; this.showT = this.showK = 0; },
  // the full show plays when a streak milestone lands; between streaks the lights stay a faint glow
  burst(secs) { this.showT = Math.max(this.showT, secs); if (this.active && this.kickOk(this.tt)) this.flash(this.tt, 0.26, col.sun); },
  end() { this.showT = 0; },
  get active() { return !S.lightsOff && !reduce.matches && LM && music.on; },
  update(dt, now) {
    this.showT = Math.max(0, this.showT - dt); this.showK += ((this.showT > 0 ? 1 : 0) - this.showK) * Math.min(1, dt * (this.showT > 0 ? 8 : 1.6)); if (this.showK < 0.01) this.showK = 0;
    this.strobe = Math.max(0, this.strobe - dt * 8); this.kickE = Math.max(0, this.kickE - dt * 4); this.snareE = Math.max(0, this.snareE - dt * 5);
    for (const b of this.bolts) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
    this.bolts = this.bolts.filter((b) => b.life > 0);
    if (!LM || !music.on) return;
    const t = music.time(now); if (t < 0) return; this.tt = t;
    if (t < this.last - 1) { this.ik = this.is = this.ih = 0; this.beat = -9; } // the track looped
    this.last = t;
    const per = 60 / LM.bpm, bi = Math.floor((t - (LM.phase % per)) / per);
    if (bi !== this.beat) { this.beat = bi; beatPulse = 1; this.onBeat(bi, t); }
    const fire = (arr, key, fn) => { while (this[key] < arr.length && arr[this[key]] <= t) { if (t - arr[this[key]] < 0.18) fn(arr[this[key]]); this[key]++; } };
    fire(LM.kick, 'ik', () => this.onKick(t)); fire(LM.snare, 'is', () => this.onSnare()); fire(LM.hat, 'ih', () => this.onHat());
    const i = Math.min(LM.env.low.length - 1, Math.floor(t * LM.fps)), E = LM.env;
    this.e.low = E.low[i] / 255; this.e.mid = E.mid[i] / 255; this.e.high = E.high[i] / 255; this.e.sec = E.sec[i] / 255;
  },
  onBeat(bi, t) {
    if (((bi - LM.barSlot) % 4 + 4) % 4 === 0) { this.fan = (this.fan + 1) % 4; if (this.showK > 0.3 && this.kickOk(t)) this.flash(t, 0.26, this.fan % 2 ? col.blue : col.red); }
  },
  kickOk(t) { return t - this.lastStrobe >= 0.34 || t < this.lastStrobe; }, // never more than ~3 flashes a second
  flash(t, a, c) { this.strobe = Math.max(this.strobe, a / 0.26); this.strobeCol = c; this.lastStrobe = t; },
  onKick(t) {
    this.kickE = 1; if (this.showK < 0.3) return;
    if (this.kickOk(t)) this.flash(t, 0.2, '#ffffff');
    if (this.bolts.length < 22) this.bolt(0.55 + this.e.sec * 0.5);
  },
  onSnare() { this.snareE = 1; if (this.showK > 0.3 && this.bolts.length < 22) { this.bolt(1); this.bolt(1); } },
  onHat() { if (this.showK > 0.3 && this.e.high > 0.55 && this.bolts.length < 18 && Math.random() < 0.35) this.bolt(0.6, true); },
  bolt(power, small) { // a laser bolt shot from a random point on the screen edge across it, in any direction
    const side = Math.random() * 4 | 0, u = Math.random(), diag = Math.hypot(W, H);
    let x, y, a;
    if (side === 0) { x = u * W; y = -10; a = Math.PI / 2; } else if (side === 1) { x = W + 10; y = u * H; a = Math.PI; } else if (side === 2) { x = u * W; y = H + 10; a = -Math.PI / 2; } else { x = -10; y = u * H; a = 0; }
    a += (Math.random() - 0.5) * 1.9; const v = diag * (small ? 1.2 : 1.9) * (0.8 + Math.random() * 0.5);
    const cs = [col.blue, col.red, col.sun, col.ok, '#9b5cff'];
    this.bolts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, len: diag * (small ? 0.12 : 0.28), life: diag / v * 1.1, c: cs[Math.random() * cs.length | 0], w: (small ? 2 : 3.5) * power });
  },
  draw() {
    if (!this.active) return;
    const t = this.tt, per = 60 / LM.bpm, bp = (t - (LM.phase % per)) / per, diag = Math.hypot(W, H), e = this.e;
    const level = 0.1 + 0.9 * this.showK * (0.4 + e.sec * 0.4 + this.kickE * 0.25 + e.mid * 0.2);
    const cs = [col.blue, col.red, col.sun, col.ok, '#9b5cff'];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    // rigs in the corners and top centre; the pattern changes every bar and every angle is reachable
    const rigs = [[0, 0, 0.78], [W, 0, 2.36], [0, H, -0.78], [W, H, -2.36], [W / 2, -4, 1.57]];
    rigs.forEach(([x, y, aim], k) => {
      const nb = 2 + Math.floor(this.showK * (1 + e.sec * 3 + this.kickE)), pat = this.fan, dir = k % 2 ? -1 : 1;
      let spread = 0.28, sweep;
      if (pat === 0) sweep = Math.sin(bp * Math.PI / 2 + k) * 0.8;               // slow sweep
      else if (pat === 1) { sweep = Math.sin(bp * Math.PI) * 1.2; spread = 0.4; }   // fast cross-fire
      else if (pat === 2) { sweep = dir * bp * Math.PI / 2; spread = TAU / (nb + 1); } // full spin, every direction
      else { sweep = Math.sin(bp * Math.PI / 2) * 0.5; spread = 0.12 + 0.35 * (0.5 + 0.5 * Math.sin(bp * Math.PI / 2 + k)); } // open and close
      const c = cs[(k + (this.beat >> 2)) % cs.length]; ctx.strokeStyle = c;
      ctx.beginPath();
      for (let j = 0; j < nb; j++) { const a = aim + sweep + (j - (nb - 1) / 2) * spread; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * diag * 1.2, y + Math.sin(a) * diag * 1.2); }
      ctx.globalAlpha = 0.10 * level; ctx.lineWidth = 16; ctx.stroke();
      ctx.globalAlpha = 0.22 * level; ctx.lineWidth = 6; ctx.stroke();
      ctx.globalAlpha = 0.55 * level; ctx.lineWidth = 1.6; ctx.stroke();
    });
    for (const b of this.bolts) {
      const d = Math.hypot(b.vx, b.vy), tx = b.x - b.vx / d * b.len, ty = b.y - b.vy / d * b.len;
      ctx.strokeStyle = b.c; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y);
      ctx.globalAlpha = 0.25; ctx.lineWidth = b.w * 4; ctx.stroke(); ctx.globalAlpha = 0.9; ctx.lineWidth = b.w; ctx.stroke();
    }
    ctx.restore();
  },
  drawStrobe() { if (this.active && this.strobe > 0) { ctx.globalAlpha = Math.min(0.26, this.strobe * 0.26); ctx.fillStyle = this.strobeCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } },
};
function sfxHit(combo, grade) {
  const semi = PENT[Math.min(combo, PENT.length - 1)];
  tone(hz(semi - 5), 0.12, 'triangle', 0.16);
  if (grade === 'Perfect') { tone(hz(semi + 7), 0.18, 'sine', 0.08, 0.05); tone(hz(semi + 12), 0.22, 'sine', 0.06, 0.1); }
}
function sfxMilestone() { [0, 4, 7, 12, 16].forEach((s, i) => tone(hz(s), 0.2, 'square', 0.06, i * 0.045)); }
function sfxPower() { [0, 7, 12].forEach((s, i) => tone(hz(s + 7), 0.15, 'triangle', 0.1, i * 0.06)); }
function sfxMiss() { tone(150, 0.3, 'sawtooth', 0.12, 0, null, 55); }
function sfxLevel() { [0, 3, 7, 10, 14].forEach((s, i) => tone(hz(s + 3), 0.14, 'square', 0.06, i * 0.05)); }

/* ---------- streak, missions, achievements ---------- */
const effStreak = () => (S.lastDay === localDay() || S.lastDay === yesterday() ? S.streak : 0);
function touchStreak() {
  const d = localDay(); if (S.lastDay === d) return 0;
  S.streak = S.lastDay === yesterday() ? S.streak + 1 : 1; S.bestStreak = Math.max(S.bestStreak, S.streak); S.lastDay = d;
  const bonus = Math.min(S.streak, 7) * 5; S.sparks += bonus; save();
  toast(`${S.streak}-day streak. +${bonus} sparks`, true); ev('streak', { days: S.streak }); return bonus;
}
const MISSIONS = [
  { id: 'tri', t: 'Draw 15 triangles', goal: 15, on: 'clear', v: (p) => (p.k === 'triangle' ? 1 : 0) },
  { id: 'circ', t: 'Draw 15 circles', goal: 15, on: 'clear', v: (p) => (p.k === 'circle' ? 1 : 0) },
  { id: 'sq', t: 'Draw 12 squares', goal: 12, on: 'clear', v: (p) => (p.k === 'square' ? 1 : 0) },
  { id: 'star', t: 'Draw 8 stars', goal: 8, on: 'clear', v: (p) => (p.k === 'star' ? 1 : 0) },
  { id: 'heart', t: 'Draw 8 hearts', goal: 8, on: 'clear', v: (p) => (p.k === 'heart' ? 1 : 0) },
  { id: 'perf10', t: 'Get 10 Perfects', goal: 10, on: 'clear', v: (p) => (p.grade === 'Perfect' ? 1 : 0) },
  { id: 'clear40', t: 'Clear 40 shapes', goal: 40, on: 'clear', v: () => 1 },
  { id: 'combo10', t: 'Reach a 10 combo', goal: 10, on: 'combo', mx: true, v: (p) => p.combo },
  { id: 'combo20', t: 'Reach a 20 combo', goal: 20, on: 'combo', mx: true, v: (p) => p.combo },
  { id: 'score1500', t: 'Score 1,500 in one run', goal: 1500, on: 'end', mx: true, v: (p) => p.score },
  { id: 'lvl4', t: 'Reach level 4', goal: 4, on: 'end', mx: true, v: (p) => p.level },
  { id: 'games3', t: 'Play 3 games', goal: 3, on: 'end', v: () => 1 },
  { id: 'power2', t: 'Collect 2 power-ups', goal: 2, on: 'power', v: () => 1 },
];
function ensureMissions() {
  const d = localDay(); if (S.missions.day === d && S.missions.list.length) return;
  const r = rng(hashStr('missions:' + d)), pool = MISSIONS.slice(), pick = [];
  while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  S.missions = { day: d, list: pick.map((m) => ({ id: m.id, prog: 0, done: false, paid: false })), bonus: false }; save();
}
function mission(kind, p) {
  ensureMissions(); let changed = false;
  for (const m of S.missions.list) {
    if (m.done) continue; const def = MISSIONS.find((x) => x.id === m.id); if (!def || def.on !== kind) continue;
    const v = def.v(p); if (!v) continue;
    const before = m.prog; m.prog = def.mx ? Math.max(m.prog, v) : m.prog + v; if (m.prog !== before) changed = true;
    if (m.prog >= def.goal) { m.prog = def.goal; m.done = true; S.sparks += 50; toast(`Mission done: ${def.t}. +50 sparks`, true); ev('mission_complete', { id: def.id }); }
  }
  if (S.missions.list.every((m) => m.done) && !S.missions.bonus) { S.missions.bonus = true; S.sparks += 100; toast('All missions done. +100 sparks', true); }
  if (changed) save(); updateDots();
}
const ACH = [
  { id: 'first', n: 'First clear', d: 'Clear a shape', t: () => S.totals.clears >= 1 },
  { id: 'perf50', n: 'Sharp hands', d: 'Get 50 Perfects', t: () => S.totals.perfects >= 50 },
  { id: 'circ100', n: 'Circle master', d: 'Draw 100 perfect circles', t: () => (S.totals.perfByShape.circle || 0) >= 100 },
  { id: 'combo20', n: 'On a roll', d: 'Reach a 20 combo', t: () => S.totals.maxCombo >= 20 },
  { id: 'combo50', n: 'Unstoppable', d: 'Reach a 50 combo', t: () => S.totals.maxCombo >= 50 },
  { id: 'score5k', n: 'Five grand', d: 'Score 5,000 in one run', t: () => S.best >= 5000 },
  { id: 'score20k', n: 'Twenty grand', d: 'Score 20,000 in one run', t: () => S.best >= 20000 },
  { id: 'lvl8', n: 'Deep end', d: 'Reach level 8', t: () => S.totals.maxLevel >= 8 },
  { id: 'streak7', n: 'Week streak', d: 'Play 7 days in a row', t: () => S.bestStreak >= 7 },
  { id: 'games30', n: 'Regular', d: 'Play 30 games', t: () => S.totals.games >= 30 },
  { id: 'all12', n: 'Full set', d: 'Clear all 12 shapes', t: () => SHAPE_KEYS.every((k) => (S.totals.byShape[k] || 0) > 0) },
  { id: 'daily3', n: 'Daily driver', d: 'Play 3 Daily Challenges', t: () => S.totals.dailies >= 3 },
  { id: 'power10', n: 'Power player', d: 'Collect 10 power-ups', t: () => S.totals.powers >= 10 },
];
function checkAch() {
  for (const a of ACH) if (!S.ach[a.id] && a.t()) { S.ach[a.id] = localDay(); S.sparks += 100; toast(`Trophy: ${a.n}. +100 sparks`, true); ev('achievement', { id: a.id }); save(); }
  updateDots();
}
const missionsLeft = () => { ensureMissions(); return S.missions.list.filter((m) => !m.done).length; };
function updateDots() { $('goalDot').hidden = !(missionsLeft() > 0 && localDay() !== S.lastDay); }

/* ---------- toast ---------- */
let toastT = 0, toastQ = [];
function toast(s, gold) {
  const e = $('toast'); e.textContent = s; e.classList.add('on'); e.classList.toggle('gold', !!gold);
  clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), gold ? 1800 : 1200);
}

/* ---------- spawn generator (deterministic from seed) ---------- */
const GAPB = [4, 3, 3, 2.5, 2.5, 2, 2, 2, 1.5];
const POWERS = [['gold', 0.3], ['slow', 0.2], ['shield', 0.17], ['x2', 0.15], ['life', 0.1], ['blast', 0.08]];
// Open-ended runs (Endless and untimed challenges) ramp slowly so a typical run lasts about as long as the anthem (3:45).
// The 90 second Daily and Zen keep their original pacing. tools/difficulty-sim.js is the bot that picked these numbers.
const T_LEN = 30;
const T_GAP = [3.1, 3.0, 2.9, 2.8, 2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.1, 2.0];
const T_FALL = [7.2, 7.0, 6.8, 6.5, 6.2, 5.9, 5.6, 5.3, 5.0, 4.8, 4.6, 4.4];
const levelLen = (zen, tuned) => (zen || tuned ? T_LEN : 20);
function makeGen(seed, zen, feat, tuned) {
  const r = rng(seed); let nt = 0.8; const last = [-9, -9, -9], L = levelLen(zen, tuned);
  const lvAt = (t) => Math.min(zen ? 4 : 99, 1 + Math.floor(t / L));
  return {
    upTo(gt) {
      const out = [];
      while (nt <= gt) {
        const lv = lvAt(nt), breather = !zen && (nt % L) >= L - 3, u = r();
        let n = tuned ? (breather || lv < 8 ? 1 : u < 0.2 ? 2 : 1) : breather ? 1 : lv >= 7 ? (u < 0.2 ? 3 : u < 0.5 ? 2 : 1) : lv >= 4 ? (u < 0.25 ? 2 : 1) : 1;
        if (zen) n = Math.min(n, 2);
        const pool = poolFor(lv), weights = pool.map((k) => (k === feat ? 3 : 1)), wsum = weights.reduce((a, b) => a + b, 0);
        for (let i = 0; i < n; i++) {
          let x = r() * wsum, k = pool[0]; for (let j = 0; j < pool.length; j++) { x -= weights[j]; if (x <= 0) { k = pool[j]; break; } }
          const free = [0, 1, 2].filter((l) => last[l] <= nt - 1.3), pickLane = r(), pr = r(), pt = r();
          let pw = null;
          if (lv >= 2 && !breather && pr < 0.09) { let y = pt, acc = 0; for (const [name, w] of POWERS) { acc += w; if (y <= acc) { pw = name; break; } } pw = pw || 'gold'; }
          if (free.length) { const lane = free[Math.floor(pickLane * free.length)]; last[lane] = nt; out.push({ t: nt, k, lane, pw }); }
        }
        nt += (tuned ? T_GAP[Math.min(lv - 1, T_GAP.length - 1)] : 60 / bpmFor(lv, zen) * GAPB[Math.min(lv - 1, GAPB.length - 1)] * (zen ? 1.35 : 1)) * (breather ? 1.8 : 1);
      }
      return out;
    },
  };
}
const fallTime = (lv, zen, tuned) => (zen ? 7 : tuned ? T_FALL[Math.min(lv - 1, T_FALL.length - 1)] : Math.max(2.9, Math.max(6, 12 - lv) * 60 / bpmFor(lv, false)));

/* ---------- state ---------- */
let st = 'menu', cards = [], fx = [], ink = [], drawing = null, finTimer = 0, overTimer = 0, overReady = false;
let run = null, lastMode = { id: 'endless' }, lastRun = null, token = null, sparkAcc = 0;
let shake = 0, beatPulse = 0, flashA = 0, flashC = '#fff', comboPulse = 0;
let t0menu = 0, menuNext = 0, demo = null;
const geo = () => { const cw = Math.min((W - 40) / 3, 118), ch = cw * 1.22, gap = Math.min(14, (W - cw * 3) / 4); return { cw, ch, gap, hitY: H * 0.8 }; };
const laneX = (i) => { const { cw, gap } = geo(); return W / 2 + (i - 1) * (cw + gap) - cw / 2; };
const multFor = (combo) => Math.min(5, 1 + Math.floor(combo / 5) * 0.5);
const PCOL = { gold: '#ffd23d', slow: '#7dffb2', shield: '#2ef2ff', x2: '#ff3ea5', life: '#ff3ea5', blast: '#ffffff' };
const PLABEL = { gold: 'x3 gold', slow: 'slow', shield: 'shield', x2: 'x2', life: '+life', blast: 'blast' };

function modeInfo(id, opts = {}) {
  if (id === 'daily') return { id, name: 'Daily', timed: 90, lives: true, seed: hashStr('shaperush:' + utcDay()), server: 'daily', day: utcDay() };
  if (id === 'zen') return { id, name: 'Zen', timed: 0, lives: false, seed: (Math.random() * 2 ** 32) >>> 0, server: null };
  if (id === 'challenge') return { id, name: 'Challenge', timed: opts.timed ? 90 : 0, lives: true, seed: opts.seed, server: null, beat: opts.beat, from: opts.from, daily: !!opts.timed };
  return { id: 'endless', name: 'Endless', timed: 0, lives: true, seed: (Math.random() * 2 ** 32) >>> 0, server: 'endless' };
}

function start(id, opts) {
  const m = modeInfo(id, opts); lastMode = { id, opts }; const tuned = id !== 'zen' && !m.timed;
  initAudio();
  const bonus = touchStreak();
  ensureMissions();
  const week = id === 'challenge' && Number.isFinite(opts.week) ? opts.week : weekIdx(), feat = SHAPE_KEYS[week % SHAPE_KEYS.length];
  const ref = id === 'daily' ? ((S.daily[m.day] || {}).best || 0) : S.best;
  run = {
    m, week, zen: id === 'zen', tuned, seed: m.seed, gen: makeGen(m.seed, id === 'zen', feat, tuned), feat,
    score: 0, combo: 0, maxCombo: 0, lives: 3, gt: 0, level: 1, cleared: 0, accSum: 0, perfects: 0, hist: [], shapes: {},
    shields: 0, slowT: 0, x2T: 0, ref, passed: false, powers: 0, streakBonus: bonus || 0, ended: false, trailT: 0,
  };
  cards = []; fx = []; ink = []; st = 'play'; shake = 0; flashA = 0; sparkAcc = 0;
  clearTimeout(overTimer); overReady = false; $('gameOver').hidden = true;
  for (const o of ['menu', 'over', 'paused', 'hs', 'goals']) $(o).hidden = true;
  $('hud').hidden = false; resize();
  token = null;
  if (m.server) fetch('/api/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: m.server }) }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.token) token = j.token; }).catch(() => {});
  music.start(); hud();
  if (id === 'daily') ev('daily_start', { day: m.day });
  ev('game_start', { best_score: S.best, mode: id });
}
function hud() {
  if (!run) return;
  $('score').textContent = fmt(run.score); $('lvl').textContent = run.level;
  $('lives').textContent = run.zen ? '∞' : '♥'.repeat(run.lives) + '♡'.repeat(Math.max(0, 3 - run.lives));
}
function endRun(reason) {
  if (!run || run.ended) return; run.ended = true; st = 'over'; music.stop(); clearTimeout(finTimer); drawing = null; ink = [];
  const r = run, avg = r.cleared ? Math.round(r.accSum / r.cleared) : 0, prevBest = S.best;
  const runSparks = r.zen ? 0 : Math.floor(r.score / 50) + (r.m.id === 'daily' ? 20 : 0);
  S.sparks += runSparks;
  S.totals.games++; S.totals.maxCombo = Math.max(S.totals.maxCombo, r.maxCombo); S.totals.maxLevel = Math.max(S.totals.maxLevel, r.level);
  const counts = !r.zen; let newBest = false;
  if (counts && r.score > S.best) { S.best = r.score; newBest = r.score > 0 && prevBest > 0; }
  if (r.m.id === 'daily') { const d = S.daily[r.m.day] || { best: 0, plays: 0 }; d.plays++; d.best = Math.max(d.best, r.score); S.daily[r.m.day] = d; S.totals.dailies++; }
  mission('end', { score: r.score, level: r.level }); checkAch(); save();
  lastRun = { week: r.week, score: r.score, level: r.level, cleared: r.cleared, combo: r.maxCombo, mode: r.m, seed: r.seed, hist: r.hist.slice(-24), shapes: Object.keys(r.shapes), perfects: r.perfects, prevBest, avg };
  $('ovT').textContent = reason === 'time' ? "Time's up" : reason === 'quit' ? 'Run ended' : 'Game over';
  $('fs').textContent = fmt(r.score); $('fc').textContent = r.cleared; $('fa').textContent = avg + '%';
  $('fk').textContent = r.maxCombo; $('fp').textContent = r.perfects; $('fsp').textContent = '+' + (runSparks + r.streakBonus);
  const nb = $('newbest'); nb.hidden = !newBest; nb.textContent = newBest ? 'New best score!' : '';
  $('bestO').textContent = `Best: ${fmt(S.best)}` + (r.m.id === 'daily' && S.daily[r.m.day] ? ` · Today: ${fmt(S.daily[r.m.day].best)}` : '');
  $('near').textContent = ''; setNear(lastRun, newBest);
  $('subm').textContent = ''; $('subbtn').disabled = false;
  $('sub').hidden = !(r.score > 0 && r.m.server);
  $('nm').value = S.name || '';
  $('shareBtn').hidden = $('chalBtn').hidden = r.zen || r.score <= 0;
  $('again').textContent = r.m.id === 'daily' ? 'Try again' : 'Play again';
  const showInst = deferredInstall && r.score >= 500 && !isStandalone();
  $('instBtn2').hidden = !showInst;
  $('hud').hidden = true; sfxMiss(); overReady = false;
  const go = $('gameOver'), delay = reason === 'quit' ? 0 : 2000;
  const reveal = () => { go.hidden = true; go.classList.remove('show'); $('over').hidden = false; overReady = true; setTimeout(() => $('again').focus({ preventScroll: true }), 50); };
  clearTimeout(overTimer);
  if (delay) { go.textContent = $('ovT').textContent.toUpperCase(); go.hidden = false; void go.offsetWidth; go.classList.add('show'); overTimer = setTimeout(reveal, delay); } else reveal();
  ev('game_over', { score: r.score, level: r.level, cleared: r.cleared, avg_accuracy: avg, new_best: newBest ? 1 : 0, mode: r.m.id, max_combo: r.maxCombo });
}
async function setNear(lr, newBest) {
  const msgs = [];
  if (lr.mode.id === 'challenge' && lr.mode.beat) {
    const diff = lr.mode.beat - lr.score;
    msgs.push(diff < 0 ? `You beat ${lr.mode.from || 'your friend'} by ${fmt(-diff)} points.` : diff === 0 ? 'Dead heat.' : `${fmt(diff)} points short of ${lr.mode.from || 'your friend'}.`);
  } else if (!newBest && lr.prevBest > lr.score && lr.score > 0) {
    msgs.push(`${fmt(lr.prevBest - lr.score)} points from your best.`);
  }
  $('near').textContent = msgs.join(' ');
  if (!lr.mode.server || lr.score <= 0) return;
  try {
    const r = await fetch(lr.mode.id === 'daily' ? '/api/daily' : '/api/scores'); if (!r.ok) return;
    const j = await r.json(); const above = j.scores.filter((x) => x.score > lr.score).pop();
    if (above && lastRun === lr) {
      const per = lr.cleared ? lr.score / lr.cleared : 100, need = Math.max(1, Math.ceil((above.score - lr.score) / per));
      const m2 = `${fmt(above.score - lr.score)} points (about ${need} shape${need > 1 ? 's' : ''}) from passing ${above.name}.`;
      $('near').textContent = (msgs.length && !msgs[0].includes('best') ? msgs[0] + ' ' : '') + m2;
    }
  } catch (e) {}
}

/* ---------- input ---------- */
cv.addEventListener('pointerdown', (e) => { if (st !== 'play') return; e.preventDefault(); cv.setPointerCapture(e.pointerId); clearTimeout(finTimer); drawing = [{ x: e.clientX, y: e.clientY }]; ink.push(drawing); });
cv.addEventListener('pointermove', (e) => { if (!drawing) return; const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const p of evs) drawing.push({ x: p.clientX, y: p.clientY }); });
const up = () => { if (!drawing) return; drawing = null; clearTimeout(finTimer); finTimer = setTimeout(finish, 280); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
// Stop the browser reading a touch near the screen edge as a back/tab swipe, long-press menu or text selection.
for (const t of ['touchstart', 'touchmove']) cv.addEventListener(t, (e) => { if (st === 'play') e.preventDefault(); }, { passive: false });
for (const t of ['contextmenu', 'selectstart', 'dragstart']) cv.addEventListener(t, (e) => e.preventDefault());

function finish() {
  const strokes = ink.filter((s) => s.length > 1); ink = []; if (!strokes.length || st !== 'play') return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of strokes) for (const p of s) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  if (Math.max(x1 - x0, y1 - y0) < 18) return;
  const cand = norm(strokes.map((s) => s.map((p) => [p.x, p.y])));
  const pool = poolFor(run.level);
  const ds = pool.map((k) => ({ k, d: match(cand, TPL[k]) })).sort((a, b) => a.d - b.d);
  let top = ds[0];
  if (top.k === 'circle' || top.k === 'square') {
    const pts = strokes.flat(); let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p.x * q.y - q.x * p.y; }
    const fill = Math.abs(A / 2) / ((x1 - x0) * (y1 - y0) || 1), alt = fill > 0.8 ? 'square' : 'circle';
    if (alt !== top.k && pool.includes(alt)) top = { k: alt, d: Math.min(match(cand, TPL[alt]), THRESH - 0.01) };
  }
  // be forgiving: accept the best falling shape that is nearly as good as the overall best
  const fallingKeys = new Set(cards.filter((c) => !c.dead).map((c) => c.k));
  let pick = null;
  if (top.d < THRESH && fallingKeys.has(top.k)) pick = top;
  else { const alt = ds.find((x) => fallingKeys.has(x.k) && x.d < THRESH && x.d <= top.d + 0.6); if (alt) pick = alt; }
  if (pick) {
    const live = cards.filter((c) => !c.dead && c.k === pick.k).sort((a, b) => b.y - a.y);
    const acc = Math.round(100 * clamp((3.2 - pick.d) / 2.8, 0, 1));
    hit(live[0], acc); fx.push({ t: 'ink', s: strokes, c: col.ok, life: 0.45 });
  } else {
    run.combo = 0; lights.end(); hud(); fx.push({ t: 'ink', s: strokes, c: col.red, life: 0.45, shake: 1 }); tone(140, 0.12, 'square', 0.06); buzz(40);
    toast(top.d < THRESH ? `That looks like a ${SHAPES[top.k].name.toLowerCase()}, but none are falling` : 'Not sure what that was. Try again');
  }
  hud();
}

function givePower(pw, x, y) {
  run.powers++; S.totals.powers++; mission('power', {}); sfxPower();
  fx.push({ t: 'txt', x, y: y - 26, s: PLABEL[pw].toUpperCase(), c: PCOL[pw], life: 1.1 });
  if (pw === 'slow') run.slowT = 5;
  else if (pw === 'shield') run.shields = Math.min(2, run.shields + 1);
  else if (pw === 'x2') run.x2T = 8;
  else if (pw === 'life') { if (run.lives < 3) run.lives++; else run.score += 200; }
  else if (pw === 'blast') {
    const { cw, ch } = geo(); let n = 0;
    for (const c of cards) if (!c.dead) { c.dead = 1; n++; run.cleared++; run.score += 60; burst(laneX(c.lane) + cw / 2, c.y + ch / 2, col[SHAPES[c.k].c], 14); fx.push({ t: 'ring', x: laneX(c.lane) + cw / 2, y: c.y + ch / 2, c: col[SHAPES[c.k].c], life: 0.5, max: cw }); }
    if (n) { flash('#ffffff', 0.5); shake = Math.max(shake, 10); }
  }
  ev('power_up', { type: pw });
}
function burst(x, y, c, n, spd = 220) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 80 + Math.random() * spd; fx.push({ t: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, life: 0.6 }); } }
function flash(c, a) { if (reduce.matches) return; flashC = c; flashA = a; }

function hit(c, acc) {
  const { cw, ch } = geo(); c.dead = 1; const r = run; r.combo++; r.maxCombo = Math.max(r.maxCombo, r.combo); r.cleared++; r.accSum += acc;
  const grade = acc >= 80 ? 'Perfect' : acc >= 55 ? 'Great' : acc >= 35 ? 'Good' : 'OK';
  const tierMul = { Perfect: 1.25, Great: 1.1, Good: 1, OK: 0.9 }[grade];
  const bonus = Math.max(c.k === r.feat ? 3 : 1, c.pw === 'gold' ? 3 : 1) * (r.x2T > 0 ? 2 : 1);
  const pts = Math.round((50 + acc * 1.5) * multFor(r.combo) * tierMul * bonus); r.score += pts;
  if (grade === 'Perfect') r.perfects++;
  r.hist.push(grade === 'Perfect' ? 'P' : grade === 'Great' ? 'G' : 'g'); r.shapes[c.k] = 1;
  S.totals.clears++; S.totals.byShape[c.k] = (S.totals.byShape[c.k] || 0) + 1;
  if (grade === 'Perfect') { S.totals.perfects++; S.totals.perfByShape[c.k] = (S.totals.perfByShape[c.k] || 0) + 1; }
  const x = laneX(c.lane) + cw / 2, y = c.y + ch / 2, sh = col[SHAPES[c.k].c];
  burst(x, y, sh, grade === 'Perfect' ? 26 : 16);
  fx.push({ t: 'txt', x, y, s: `${grade} +${fmt(pts)}`, c: grade === 'Perfect' ? col.sun : col.ink, life: 0.9 });
  if (grade === 'Perfect') { fx.push({ t: 'snap', k: c.k, x: x - cw * 0.31, y: c.y + ch * 0.16, s: cw * 0.62, c: sh, life: 0.55 }); fx.push({ t: 'ring', x, y, c: sh, life: 0.45, max: cw * 1.1 }); flash(sh, 0.12); }
  sfxHit(r.combo, grade); buzz(grade === 'Perfect' ? 25 : 12);
  if (c.pw) givePower(c.pw, x, y);
  if (r.combo === 5 || (r.combo >= 10 && r.combo % 10 === 0)) {
    fx.push({ t: 'big', s: `${r.combo} combo`, c: col.sun, life: 1.1 }); lights.burst(r.combo < 10 ? 6 : r.combo < 20 ? 10 : 14); sfxMilestone(); comboPulse = 1; flash(col.sun, 0.18); shake = Math.max(shake, 5);
  }
  if (!r.passed && r.ref > 0 && r.score > r.ref && !r.zen) { r.passed = true; fx.push({ t: 'big', s: 'New best', c: PCOL.gold, life: 1.2 }); burst(W / 2, hudH + 40, PCOL.gold, 30, 320); sfxMilestone(); }
  mission('clear', { k: c.k, grade }); mission('combo', { combo: r.combo }); checkAch();
}

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); render(); requestAnimationFrame(frame); }
function update(dt) {
  const { ch, hitY, cw } = geo();
  lights.update(dt, performance.now());
  beatPulse = Math.max(0, beatPulse - dt * 5); comboPulse = Math.max(0, comboPulse - dt * 3); flashA = Math.max(0, flashA - dt * 1.4); shake = Math.max(0, shake - dt * 30);
  if (st === 'play') {
    const r = run; r.slowT = Math.max(0, r.slowT - dt); r.x2T = Math.max(0, r.x2T - dt);
    const ts = r.slowT > 0 ? 0.55 : 1, gdt = dt * ts; r.gt += gdt;
    const lv = Math.min(r.zen ? 4 : 99, 1 + Math.floor(r.gt / levelLen(r.zen, r.tuned)));
    if (lv !== r.level) { r.level = lv; hud(); ev('level_up', { level: lv }); if (!r.zen) { fx.push({ t: 'big', s: `Level ${lv}`, c: col.blue, life: 1.1 }); sfxLevel(); flash(col.blue, 0.15); } }
    for (const e of r.gen.upTo(r.gt)) cards.push({ k: e.k, lane: e.lane, y: -ch, dead: 0, pw: e.pw });
    const sp = (hitY + ch) / fallTime(r.level, r.zen, r.tuned);
    for (const c of cards) {
      if (c.dead) continue; c.y += sp * gdt;
      if (c.y + ch >= hitY) {
        c.dead = 2; r.hist.push('m'); r.combo = 0; lights.end(); const x = laneX(c.lane) + cw / 2;
        if (r.shields > 0) { r.shields--; fx.push({ t: 'txt', x, y: hitY - 30, s: 'Shield!', c: PCOL.shield, life: 0.9 }); fx.push({ t: 'ring', x, y: hitY, c: PCOL.shield, life: 0.5, max: cw * 1.2 }); tone(660, 0.15, 'triangle', 0.1); }
        else {
          ev('shape_missed', { shape: c.k, level: r.level, lives_left: r.lives - (r.zen ? 0 : 1) }); buzz(120); sfxMiss(); shake = Math.max(shake, 9); flash(col.red, 0.28);
          for (let i = 0; i < 12; i++) { const a = -Math.random() * 3.14, v = 60 + Math.random() * 160; fx.push({ t: 'p', x, y: hitY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: col.red, life: 0.5 }); }
          if (!r.zen) { r.lives--; hud(); if (r.lives <= 0) { endRun('lives'); break; } }
        }
        hud();
      }
    }
    if (st === 'play' && r.m.timed && r.gt >= r.m.timed) endRun('time');
    if (st === 'play' && SKIN_TRAIL() === 'sparkle' && drawing && drawing.length) { const p = drawing[drawing.length - 1]; if (Math.random() < 0.6) fx.push({ t: 'p', x: p.x, y: p.y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, c: Math.random() < 0.5 ? col.sun : col.blue, life: 0.4 }); }
  } else if (st === 'menu') {
    t0menu += dt;
    if (!reduce.matches) demoStep(dt);
    else { // reduced motion: a few cards drift down, no hit line, no drawing
      menuNext -= dt;
      if (menuNext <= 0) { menuNext = 1.4; const free = [0, 1, 2].filter((l) => !cards.some((c) => c.lane === l && c.y < ch * 0.5)); if (free.length) cards.push({ k: SHAPE_KEYS[Math.random() * 12 | 0], lane: free[Math.random() * free.length | 0], y: -ch, dead: 0, pw: null }); }
      for (const c of cards) c.y += H * 0.09 * dt; cards = cards.filter((c) => c.y < H);
    }
  }
  cards = cards.filter((c) => !c.dead);
  for (const f of fx) { f.life -= dt; if (f.t === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 400 * dt; } if (f.t === 'txt') f.y -= 40 * dt; }
  fx = fx.filter((f) => f.life > 0);
}
/* ---------- menu demo: a silent ghost player clears falling cards behind the menu ---------- */
const demoReset = () => { demo = { t: 0, next: 0.3, wait: 0.9, n: 0, g: null }; cards = []; fx = []; ink = []; };
function ghostPath(k) { // the card's own shape, resampled and wobbled like a hand
  const s = clamp(W * 0.46, 120, 200), ox = W / 2 - s / 2 + (Math.random() - 0.5) * W * 0.16, oy = H * 0.47 - s / 2 + (Math.random() - 0.5) * H * 0.08;
  const sk = 0.92 + Math.random() * 0.16, ph = Math.random() * 9, ph2 = Math.random() * 9;
  return SHAPES[k].s.map((stk) => {
    const out = [];
    for (let i = 1; i < stk.length; i++) { const a = stk[i - 1], b = stk[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5)); for (let j = out.length && 1; j <= n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
    return out.map((p, i) => ({ x: ox + (p[0] - 50) * sk * s / 100 + s / 2 + Math.sin(i * 0.45 + ph) * 1.6, y: oy + (p[1] - 50) * sk * s / 100 + s / 2 + Math.sin(i * 0.31 + ph2) * 1.6 }));
  });
}
function demoStep(dt) {
  if (!demo) demoReset();
  const D = demo, { ch, hitY, cw } = geo(); D.t += dt; D.next -= dt;
  if (D.next <= 0) {
    D.next = 1.0 + Math.random() * 0.9;
    const free = [0, 1, 2].filter((l) => !cards.some((c) => c.lane === l && c.y < ch * 0.4));
    if (free.length) { const pool = poolFor(D.n < 3 ? 1 : D.n < 7 ? 3 : 5); D.n++; cards.push({ k: pool[Math.random() * pool.length | 0], lane: free[Math.random() * free.length | 0], y: -ch, dead: 0, pw: Math.random() < 0.12 ? 'gold' : null }); }
  }
  const sp = (hitY + ch) / 4.6;
  for (const c of cards) {
    if (c.dead) continue; c.y += sp * dt;
    if (c.y + ch >= hitY) { c.dead = 2; D.combo = 0; burst(laneX(c.lane) + cw / 2, hitY, col.red, 10); } // only if the ghost was too slow
  }
  if (!D.g) {
    D.wait -= dt;
    const c = D.wait <= 0 && cards.filter((x) => !x.dead && !x.tg && x.y > H * 0.06).sort((a, b) => b.y - a.y)[0];
    if (c) { c.tg = 1; const paths = ghostPath(c.k), tot = paths.reduce((a, p) => a + p.length, 0); D.g = { c, paths, tot, shown: 0, t: 0, dur: 0.55 + Math.min(0.5, tot / 160), hold: 0.28, cur: null, si: 0, pi: 0 }; }
    return;
  }
  const g = D.g; g.t += dt;
  const want = Math.min(g.tot, Math.floor(g.tot * g.t / g.dur));
  while (g.shown < want) {
    const path = g.paths[g.si]; if (!path) break;
    if (!g.cur) { g.cur = []; ink.push(g.cur); }
    g.cur.push(path[g.pi++]); g.shown++;
    if (g.pi >= path.length) { g.si++; g.pi = 0; g.cur = null; }
  }
  if (g.shown >= g.tot) {
    g.hold -= dt;
    if (g.hold <= 0) {
      const c = g.c, x = laneX(c.lane) + cw / 2, y = c.y + ch / 2, sh = col[SHAPES[c.k].c], perfect = Math.random() < 0.7;
      if (!c.dead) {
        c.dead = 1; D.combo = (D.combo || 0) + 1; burst(x, y, sh, perfect ? 26 : 16);
        fx.push({ t: 'txt', x, y, s: perfect ? 'Perfect' : 'Great', c: perfect ? col.sun : col.ink, life: 0.9 });
        if (perfect) { fx.push({ t: 'snap', k: c.k, x: x - cw * 0.31, y: c.y + ch * 0.16, s: cw * 0.62, c: sh, life: 0.55 }); fx.push({ t: 'ring', x, y, c: sh, life: 0.45, max: cw * 1.1 }); }
        if (c.pw === 'gold') fx.push({ t: 'txt', x, y: y - 26, s: 'X3 GOLD', c: PCOL.gold, life: 1.1 });
      }
      fx.push({ t: 'ink', s: ink.filter((s) => s.length > 1), c: col.ok, life: 0.45 }); ink = [];
      D.g = null; D.wait = 0.15 + Math.random() * 0.35;
    }
  }
}
/* ---------- menu how-to: a looping mini demo replaces the written instructions ---------- */
const hv = $('howCv'), hx = hv.getContext('2d'), HOW_K = ['circle', 'triangle', 'star', 'heart', 'zigzag', 'square'], HOW_T = 3.8, howDense = {};
let howRaf = 0, howT0 = 0;
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const strokesFor = (k) => howDense[k] || (howDense[k] = SHAPES[k].s.map((stk) => { const out = []; for (let i = 1; i < stk.length; i++) { const a = stk[i - 1], b = stk[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let j = out.length && 1; j <= n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } return out; }));
function howDraw(t) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = hv.clientWidth, h = hv.clientHeight; if (!w || !h) return;
  if (hv.width !== Math.round(w * dpr) || hv.height !== Math.round(h * dpr)) { hv.width = Math.round(w * dpr); hv.height = Math.round(h * dpr); }
  const g = hx, i = Math.floor(t / HOW_T), p = t % HOW_T, k = HOW_K[i % HOW_K.length], c = css('--' + SHAPES[k].c), ease = (x) => x * x * (3 - 2 * x), q = (x) => clamp(x, 0, 1);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
  const lx = w * 0.07, lw = w * 0.3, hitY = h * 0.76, cs = Math.min(lw - 12, h * 0.46), ch = cs * 1.08, cx = lx + (lw - cs) / 2;
  g.fillStyle = 'rgba(42,26,85,.35)'; g.fillRect(lx, 0, lw, hitY + 4);
  g.strokeStyle = css('--red'); g.shadowColor = css('--red'); g.shadowBlur = 10; g.lineWidth = 3; g.beginPath(); g.moveTo(lx - 4, hitY + 4); g.lineTo(lx + lw + 4, hitY + 4); g.stroke(); g.shadowBlur = 0;
  const cy = -ch * 0.6 + (hitY - ch - 6 + ch * 0.6) * q(p / 2.6), cleared = p >= 2.6;
  if (!cleared) { // the falling card
    g.fillStyle = css('--card'); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.roundRect(cx, cy, cs, ch, 10); g.fill(); g.stroke();
    g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = 8; g.lineWidth = 3; g.beginPath();
    for (const stk of SHAPES[k].s) stk.forEach((pt, j) => { const px = cx + cs * 0.16 + pt[0] / 100 * cs * 0.68, py = cy + cs * 0.1 + pt[1] / 100 * cs * 0.68; j ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); g.shadowBlur = 0;
    g.fillStyle = css('--soft'); g.font = `500 ${Math.round(cs * 0.15)}px Rajdhani,sans-serif`; g.textAlign = 'center'; g.fillText(SHAPES[k].name, cx + cs / 2, cy + ch - ch * 0.07);
  }
  const ds = Math.min(w * 0.5, h * 0.66), dx = w * 0.43 + (w * 0.52 - ds) / 2, dy = h * 0.06; // draw area
  g.strokeStyle = css('--grid'); g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.roundRect(dx - 8, dy - 4, ds + 16, ds + 8, 12); g.stroke(); g.setLineDash([]);
  const prog = ease(q((p - 0.5) / 1.5)), fade = 1 - q((p - 2.7) / 0.4), strokes = strokesFor(k), tot = strokes.reduce((a, s) => a + s.length, 0), want = Math.floor(tot * prog);
  if (p < 0.5) { g.fillStyle = css('--soft'); g.globalAlpha = 0.7; g.font = `500 ${Math.round(h * 0.1)}px Rajdhani,sans-serif`; g.textAlign = 'center'; g.fillText('draw here', dx + ds / 2, dy + ds / 2); g.globalAlpha = 1; }
  let shown = 0, tip = null; g.globalAlpha = fade; g.strokeStyle = p >= 2.3 ? css('--ok') : css('--blue'); g.shadowColor = g.strokeStyle; g.shadowBlur = 10; g.lineWidth = 4;
  for (const stk of strokes) { if (shown >= want) break; g.beginPath(); stk.forEach((pt, j) => { if (shown + j > want) return; const px = dx + pt[0] / 100 * ds, py = dy + pt[1] / 100 * ds; j ? g.lineTo(px, py) : g.moveTo(px, py); tip = [px, py]; }); g.stroke(); shown += stk.length; }
  g.shadowBlur = 0;
  if (tip && prog < 1) { g.fillStyle = 'rgba(244,240,255,.85)'; g.beginPath(); g.arc(tip[0], tip[1], 9, 0, 7); g.fill(); g.strokeStyle = css('--ink'); g.lineWidth = 2; g.beginPath(); g.arc(tip[0], tip[1], 14, 0, 7); g.stroke(); } // finger
  g.globalAlpha = 1;
  if (cleared) { // burst, ring and score text where the card was
    const b = p - 2.6, bx = cx + cs / 2, by = hitY - ch / 2 - 6; g.globalAlpha = 1 - q(b / 0.7); g.fillStyle = c;
    for (let n = 0; n < 16; n++) { const a = n / 16 * 6.283 + (n % 2) * 0.2, d = (18 + (n % 3) * 9) * (1 + b * 4); g.beginPath(); g.arc(bx + Math.cos(a) * d, by + Math.sin(a) * d, 3, 0, 7); g.fill(); }
    g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(bx, by, cs * 0.3 + b * cs * 0.9, 0, 7); g.stroke();
    g.globalAlpha = 1 - q((b - 0.3) / 0.6); g.fillStyle = css('--sun'); g.font = `400 ${Math.round(h * 0.11)}px Audiowide,sans-serif`; g.textAlign = 'center'; g.fillText('Perfect', bx, by - b * 30); g.globalAlpha = 1;
  }
  g.fillStyle = css('--soft'); g.font = `500 ${Math.round(Math.min(17, w * 0.047))}px Rajdhani,sans-serif`; g.textAlign = 'center';
  g.fillText(p < 0.5 ? 'Cards fall toward the line' : p < 2.3 ? 'Draw the shape anywhere' : 'Cleared! Miss 3 and it\'s game over', w / 2, h - 8);
}
function howLoop(now) { howRaf = 0; if ($('menu').hidden || $('how').hidden || document.hidden) return; howDraw(Math.max(0, now - howT0) / 1000); howRaf = requestAnimationFrame(howLoop); }
function howStart() {
  if ($('how').hidden || $('menu').hidden) return;
  if (reduce.matches) { howDraw(2.2); return; } // one still frame for reduced motion
  if (!howRaf) { howT0 = performance.now(); howRaf = requestAnimationFrame(howLoop); }
}
document.addEventListener('visibilitychange', howStart);
addEventListener('resize', () => { if (reduce.matches) howDraw(2.2); });
const SKIN_TRAIL = () => S.eq.trail;

function shapePath(k, x, y, s) { ctx.beginPath(); for (const stk of SHAPES[k].s) stk.forEach((p, i) => { const px = x + p[0] / 100 * s, py = y + p[1] / 100 * s; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); }
function rr(x, y, w, h2, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h2, r) : ctx.rect(x, y, w, h2); }
function drawCard(c) {
  const { cw, ch, hitY } = geo(), x = laneX(c.lane), y = c.y, d = Math.max(0, Math.min(1, (y + ch - (hitY - ch * 1.6)) / (ch * 1.6)));
  const sc = col[SHAPES[c.k].c], skin = S.eq.skin, special = c.pw || (run && c.k === run.feat && st === 'play');
  const edge = c.pw ? PCOL[c.pw] : sc;
  const rad = skin === 'pixel' ? 0 : 6;
  if (skin === 'glass') { const g = ctx.createLinearGradient(x, y, x, y + ch); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,.04)'); ctx.fillStyle = col.card; rr(x, y, cw, ch, rad); ctx.fill(); ctx.fillStyle = g; rr(x, y, cw, ch, rad); ctx.fill(); }
  else { ctx.fillStyle = col.card; rr(x, y, cw, ch, rad); ctx.fill(); }
  ctx.lineWidth = 2.5; ctx.strokeStyle = edge; ctx.shadowColor = edge; ctx.shadowBlur = d > 0 && st === 'play' ? 18 : 8;
  if (skin === 'pixel') ctx.setLineDash([8, 4]); rr(x, y, cw, ch, rad); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
  // header strip or label
  ctx.save(); rr(x, y, cw, ch, rad); ctx.clip();
  if (special) {
    ctx.fillStyle = edge; ctx.fillRect(x, y, cw, 17); ctx.fillStyle = '#0b0618'; ctx.font = `700 ${Math.round(cw * 0.125)}px "Rajdhani",sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(c.pw ? PLABEL[c.pw].toUpperCase() : 'WEEKLY x3', x + cw / 2, y + 13);
    if (c.pw === 'gold' && !reduce.matches) { const sh = ((performance.now() / 900) % 1.6 - 0.3) * cw; const g = ctx.createLinearGradient(x + sh - 20, y, x + sh + 20, y + 30); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, cw, ch); }
  } else { ctx.fillStyle = sc; ctx.fillRect(x, y, cw, 6); }
  ctx.restore();
  const s = cw * 0.62; ctx.lineWidth = Math.max(3, cw * 0.045); ctx.lineCap = ctx.lineJoin = skin === 'pixel' ? 'butt' : 'round'; ctx.strokeStyle = sc;
  shapePath(c.k, x + (cw - s) / 2, y + ch * 0.18, s); ctx.stroke();
  ctx.fillStyle = col.soft; ctx.font = `${Math.round(cw * 0.15)}px "Rajdhani",sans-serif`; ctx.textAlign = 'center'; ctx.fillText(SHAPES[c.k].name, x + cw / 2, y + ch - ch * 0.08);
}
function strokeInk(strokes, c, w, dx = 0, style = 'classic') {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (style === 'rainbow') { for (let i = 1; i < s.length; i++) { ctx.strokeStyle = `hsl(${(i * 9 + performance.now() / 6) % 360} 100% 62%)`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(s[i - 1].x + dx, s[i - 1].y); ctx.lineTo(s[i].x + dx, s[i].y); ctx.stroke(); } }
    else if (style === 'comet') { const n = s.length, tail = Math.min(n, 60); for (let i = n - tail + 1; i < n; i++) { const f = (i - (n - tail)) / tail; ctx.strokeStyle = c; ctx.lineWidth = 2 + (w - 1) * f; ctx.save(); ctx.globalAlpha = 0.25 + 0.75 * f; ctx.beginPath(); ctx.moveTo(s[i - 1].x + dx, s[i - 1].y); ctx.lineTo(s[i].x + dx, s[i].y); ctx.stroke(); ctx.restore(); } if (n) { ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(s[n - 1].x + dx, s[n - 1].y, w * 0.8, 0, 6.3); ctx.fill(); } }
    else { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); s.forEach((p, i) => (i ? ctx.lineTo(p.x + dx, p.y) : ctx.moveTo(p.x + dx, p.y))); ctx.stroke(); }
  }
}
function render() {
  ctx.clearRect(0, 0, W, H); const { hitY, cw, gap, ch } = geo();
  ctx.save();
  if (shake > 0 && !reduce.matches) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  // scrolling grid for motion
  const playing = st === 'play'; const off = playing ? (run.gt * 120) % 80 : demo && st === 'menu' ? (demo.t * 120) % 80 : (t0menu * 20) % 80;
  ctx.strokeStyle = col.grid; ctx.lineWidth = 1; ctx.globalAlpha = 0.25 + beatPulse * 0.15;
  for (let y = off - 80; y < H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.lineWidth = 2;
  for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(W / 2 + sgn * (cw * 0.5 + gap * 0.5), 0); ctx.lineTo(W / 2 + sgn * (cw * 0.5 + gap * 0.5), H); ctx.stroke(); }
  if (st !== 'menu' || (demo && !reduce.matches)) {
    ctx.fillStyle = col.red; ctx.globalAlpha = 0.1 + beatPulse * 0.08; ctx.fillRect(0, hitY, W, H - hitY); ctx.globalAlpha = 1;
    ctx.strokeStyle = col.red; ctx.lineWidth = 4 + beatPulse * 3; ctx.shadowColor = col.red; ctx.shadowBlur = 14 + beatPulse * 18; ctx.beginPath(); ctx.moveTo(0, hitY); ctx.lineTo(W, hitY); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = col.red; ctx.font = '16px "Rajdhani",sans-serif'; ctx.textAlign = 'left'; ctx.fillText('draw before cards reach the line', 12, hitY + 20);
  }
  if (playing || st === 'pause') lights.draw();
  for (const c of cards) drawCard(c);
  for (const f of fx) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.4));
    if (f.t === 'p') { ctx.fillStyle = f.c; ctx.fillRect(f.x - 3, f.y - 3, 6, 6); }
    else if (f.t === 'txt') { ctx.fillStyle = f.c; ctx.font = '22px "Audiowide",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.s, f.x, f.y); }
    else if (f.t === 'ink') strokeInk(f.s, f.c, 7, f.shake && !reduce.matches ? Math.sin(f.life * 60) * 6 : 0);
    else if (f.t === 'snap') { const k = 1 + (0.55 - f.life) * 0.9, s = f.s * k, cx = f.x + f.s / 2, cy = f.y + f.s / 2; ctx.strokeStyle = f.c; ctx.shadowColor = f.c; ctx.shadowBlur = 20; ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = 'round'; shapePath(f.k, cx - s / 2, cy - s / 2, s); ctx.stroke(); ctx.shadowBlur = 0; }
    else if (f.t === 'ring') { const p = 1 - f.life / 0.5; ctx.strokeStyle = f.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(2, f.max * clamp(p, 0, 1)), 0, 6.3); ctx.stroke(); }
    else if (f.t === 'big') { const sc2 = 1 + Math.max(0, f.life - 0.8) * 1.5; ctx.fillStyle = f.c; ctx.shadowColor = f.c; ctx.shadowBlur = 20; ctx.font = `${Math.round(34 * sc2)}px "Audiowide",sans-serif`; ctx.textAlign = 'center'; ctx.globalAlpha = Math.min(1, f.life * 2); ctx.fillText(f.s, W / 2, H * 0.36 - (1.2 - f.life) * 20); ctx.shadowBlur = 0; }
  }
  ctx.globalAlpha = 1;
  strokeInk(ink, col.blue, 7, 0, S.eq.trail);
  ctx.restore();
  if (playing) lights.drawStrobe();
  if (flashA > 0) { ctx.globalAlpha = Math.min(0.5, flashA); ctx.fillStyle = flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (playing) drawHud();
}
function drawHud() {
  const r = run, top = hudH + 2;
  // personal-best ghost bar
  if (r.ref > 0 && !r.zen) {
    const f = clamp(r.score / r.ref, 0, 1); ctx.fillStyle = col.grid; ctx.fillRect(0, top, W, 4); ctx.fillStyle = r.passed ? PCOL.gold : col.sun; ctx.fillRect(0, top, W * f, 4);
    ctx.fillStyle = col.soft; ctx.font = '14px "Rajdhani",sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`${r.m.id === 'daily' ? 'best today' : 'best'} ${fmt(Math.max(r.ref, r.score))}`, W - 12, top + 20);
  }
  if (r.m.timed) { const left = Math.max(0, Math.ceil(r.m.timed - r.gt)); ctx.fillStyle = left <= 10 ? col.red : col.soft; ctx.font = '16px "Audiowide",sans-serif'; ctx.textAlign = 'left'; ctx.fillText(`${left}s`, 12, top + 22); }
  if (r.combo > 1) { const sc = 1 + comboPulse * 0.25; ctx.save(); ctx.translate(W / 2, top + 40); ctx.scale(sc, sc); ctx.fillStyle = col.sun; ctx.font = '20px "Audiowide",sans-serif'; ctx.textAlign = 'center'; ctx.shadowColor = col.sun; ctx.shadowBlur = 8 + comboPulse * 12; ctx.fillText(`${r.combo} combo · x${multFor(r.combo)}`, 0, 0); ctx.restore(); }
  const chips = []; if (r.slowT > 0) chips.push(['slow ' + Math.ceil(r.slowT), PCOL.slow]); if (r.x2T > 0) chips.push(['x2 ' + Math.ceil(r.x2T), PCOL.x2]); if (r.shields > 0) chips.push(['shield' + (r.shields > 1 ? ' x' + r.shields : ''), PCOL.shield]);
  let cx = 12; ctx.font = '700 14px "Rajdhani",sans-serif'; ctx.textAlign = 'left';
  for (const [s, c] of chips) { const w = ctx.measureText(s).width + 16; ctx.fillStyle = c; rr(cx, top + 58, w, 22, 11); ctx.fill(); ctx.fillStyle = '#0b0618'; ctx.fillText(s, cx + 8, top + 74); cx += w + 6; }
}

/* ---------- boards ---------- */
let hsTab = 'all', hsMe = null;
function renderScores(list, meName, meScore) {
  const tb = $('hsb'); tb.textContent = ''; let marked = false;
  for (const r of list) {
    const tr = document.createElement('tr'); if (!marked && meName && r.name === meName && r.score === meScore) { tr.className = 'me'; marked = true; }
    for (const v of [r.rank, r.name, r.level, fmt(r.score)]) { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); } tb.appendChild(tr);
  }
  if (!list.length) { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 4; td.textContent = 'No scores yet. Be the first.'; tr.appendChild(td); tb.appendChild(tr); }
}
function copyText(txt) { try { navigator.clipboard.writeText(txt); toast('Copied. Paste it anywhere.', true); } catch (e) { toast("Couldn't copy"); } }
async function openBoards(tab, meName, meScore, preset) {
  hsTab = tab || hsTab; $('hs').hidden = false;
  document.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === hsTab)));
  if (preset) { renderScores(preset, meName, meScore); $('hsm').textContent = ''; return; }
  $('hsm').textContent = 'Loading…';
  const want = hsTab, url = want === 'week' ? '/api/scores?range=week' : '/api/scores';
  try { const r = await fetch(url); if (!r.ok) throw 0; const j = await r.json(); if (want !== hsTab) return; renderScores(j.scores, S.name, null); $('hsm').textContent = ''; }
  catch (e) { if (want !== hsTab) return; $('hsb').textContent = ''; $('hsm').textContent = "Couldn't load scores. Try again."; }
}
document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => { ev('boards_tab', { tab: b.dataset.tab }); openBoards(b.dataset.tab); }));
$('hsbtn').onclick = () => { ev('high_scores_view', { from: 'menu' }); openBoards('all'); };
$('hsbtn2').onclick = () => { ev('high_scores_view', { from: 'game_over' }); openBoards('all'); };
$('hsx').onclick = () => { $('hs').hidden = true; };
$('subbtn').onclick = async () => {
  const name = $('nm').value.trim(); if (!name) { $('subm').textContent = 'Enter a name first.'; $('nm').focus(); return; }
  if (!token || !lastRun) { $('subm').textContent = "Couldn't submit this game."; return; }
  $('subbtn').disabled = true; $('subm').textContent = 'Submitting…';
  try {
    const body = { token, name, score: lastRun.score, level: lastRun.level, cleared: lastRun.cleared }; if (lastRun.mode.id === 'daily' && S.group) body.group = S.group;
    const r = await fetch('/api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json();
    if (!r.ok) { $('subm').textContent = j.error || "Couldn't submit this score."; $('subbtn').disabled = r.status === 409 || r.status === 422; return; }
    S.name = j.name; save(); ev('post_score', { score: lastRun.score, level: lastRun.level, cleared: lastRun.cleared, mode: j.mode }); token = null; $('sub').hidden = true;
    hsTab = j.mode === 'daily' ? 'daily' : 'all'; openBoards(hsTab, j.name, lastRun.score, j.scores); $('hsm').textContent = `You're #${j.rank}`;
  } catch (e) { $('subm').textContent = "Couldn't reach the scoreboard. Try again."; $('subbtn').disabled = false; }
};

/* ---------- goals + style panels ---------- */
function openGoals() {
  ensureMissions(); const ml = $('mList'); ml.textContent = '';
  for (const m of S.missions.list) { const def = MISSIONS.find((x) => x.id === m.id); ml.append(h('div', { class: 'item' + (m.done ? ' done' : '') }, h('div', { class: 't' }, h('b', {}, def.t), h('small', {}, m.done ? 'Done. +50 sparks' : `${fmt(m.prog)} of ${fmt(def.goal)} · 50 sparks`), h('div', { class: 'bar' }, h('i', { style: `width:${Math.round(100 * m.prog / def.goal)}%` }))))); }
  const al = $('aList'); al.textContent = '';
  for (const a of ACH) { const got = S.ach[a.id]; al.append(h('div', { class: 'item' + (got ? ' done' : '') }, h('div', { class: 't' }, h('b', {}, (got ? '✓ ' : '') + a.n), h('small', {}, a.d + (got ? '' : ' · 100 sparks'))))); }
  $('goals').hidden = false; ev('goals_view');
}
$('goalsBtn').onclick = openGoals; $('goalsX').onclick = () => { $('goals').hidden = true; };

/* ---------- sharing ---------- */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function shareLink(lr, withBeat) {
  const m = lr.mode; const p = new URLSearchParams();
  if (m.id === 'daily' || (m.id === 'challenge' && m.daily)) p.set('m', 'd'); else p.set('m', 'e');
  p.set('seed', (m.id === 'daily' ? m.seed : lr.seed).toString(36)); p.set('w', lr.week.toString(36));
  if (withBeat) { p.set('beat', String(lr.score)); if (S.name) p.set('from', S.name); }
  return 'https://shaperush.me/?' + p.toString();
}
function shareText(lr) {
  const emo = { P: '🟪', G: '🟦', g: '🟩', m: '⬛' }, grid = lr.hist.map((c) => emo[c] || '').join('');
  const d = new Date(), label = lr.mode.id === 'daily' ? `Daily ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : lr.mode.name;
  return `Shape Rush ${label}\n${fmt(lr.score)} pts · ${lr.combo} combo · level ${lr.level}\n${grid}`;
}
function makeCard(lr) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d');
  g.fillStyle = col.bg; g.fillRect(0, 0, 1080, 1350);
  g.strokeStyle = col.grid; g.lineWidth = 2; for (let y = 0; y < 1350; y += 90) { g.beginPath(); g.moveTo(0, y); g.lineTo(1080, y); g.stroke(); }
  g.fillStyle = col.red; g.globalAlpha = 0.12; g.fillRect(0, 1060, 1080, 290); g.globalAlpha = 1; g.strokeStyle = col.red; g.lineWidth = 8; g.shadowColor = col.red; g.shadowBlur = 24; g.beginPath(); g.moveTo(0, 1060); g.lineTo(1080, 1060); g.stroke(); g.shadowBlur = 0;
  g.textAlign = 'center'; g.fillStyle = col.ink; g.font = '96px "Audiowide",sans-serif'; g.fillText('Shape Rush', 540, 170);
  g.fillStyle = col.soft; g.font = '500 40px "Rajdhani",sans-serif';
  const d = new Date(); g.fillText(lr.mode.id === 'daily' ? `Daily Challenge · ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : lr.mode.name, 540, 235);
  g.fillStyle = col.sun; g.shadowColor = col.sun; g.shadowBlur = 30; g.font = '190px "Audiowide",sans-serif'; g.fillText(fmt(lr.score), 540, 520); g.shadowBlur = 0;
  g.fillStyle = col.ink; g.font = '700 54px "Rajdhani",sans-serif'; g.fillText(`${lr.combo} combo · level ${lr.level} · ${lr.cleared} cleared`, 540, 610);
  // shape trail: shapes cleared this run
  const ks = lr.shapes.slice(0, 8), sz = 110, gap = 20, total = ks.length * sz + (ks.length - 1) * gap; let x = 540 - total / 2;
  g.lineWidth = 8; g.lineCap = g.lineJoin = 'round';
  for (const k of ks) { g.strokeStyle = col[SHAPES[k].c]; g.shadowColor = g.strokeStyle; g.shadowBlur = 14; g.beginPath(); for (const stk of SHAPES[k].s) stk.forEach((p, i) => { const px = x + p[0] / 100 * sz, py = 700 + p[1] / 100 * sz; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); x += sz + gap; }
  g.shadowBlur = 0;
  // accuracy strip
  const hc = { P: '#c084ff', G: col.blue, g: col.ok, m: '#4a3b6b' }, n = lr.hist.length, bw = Math.min(40, (960 - (n - 1) * 8) / Math.max(1, n)); let bx = 540 - (n * bw + (n - 1) * 8) / 2;
  for (const k of lr.hist) { g.fillStyle = hc[k] || col.grid; g.beginPath(); g.roundRect ? g.roundRect(bx, 900, bw, bw, 8) : g.rect(bx, 900, bw, bw); g.fill(); bx += bw + 8; }
  g.fillStyle = col.soft; g.font = '500 36px "Rajdhani",sans-serif'; g.fillText('Perfect · Great · Good · Missed', 540, 990);
  g.fillStyle = col.ink; g.font = '56px "Audiowide",sans-serif'; g.fillText('Can you beat it?', 540, 1180);
  g.fillStyle = col.blue; g.font = '700 52px "Rajdhani",sans-serif'; g.fillText('shaperush.me', 540, 1260);
  return c;
}
async function shareResult(challenge) {
  const lr = lastRun; if (!lr) return; ev('share', { mode: lr.mode.id, type: challenge ? 'challenge' : 'result' });
  const link = shareLink(lr, challenge), text = challenge ? `I scored ${fmt(lr.score)} on Shape Rush. Beat it on the same shapes:` : shareText(lr) + '\nPlay:';
  const full = `${text}\n${link}`;
  try {
    if (!challenge && navigator.canShare) {
      const blob = await new Promise((res) => makeCard(lr).toBlob(res, 'image/png')); const file = new File([blob], 'shape-rush.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: full }); return; }
    }
    if (navigator.share) { await navigator.share({ text: full }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  copyText(full);
  if (!challenge) { try { const url = URL.createObjectURL(await new Promise((res) => makeCard(lr).toBlob(res, 'image/png'))); const a = h('a', { href: url, download: 'shape-rush.png' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); } catch (e) {} }
}
$('shareBtn').onclick = () => shareResult(false); $('chalBtn').onclick = () => shareResult(true);

/* ---------- menu, pause, buttons ---------- */
function renderMenu() {
  ensureMissions(); updateDots();
  const s = effStreak(), atRisk = s > 0 && S.lastDay !== localDay();
  const cs = $('chStreak'); cs.textContent = s > 0 ? `${s}-day streak${atRisk ? ' at risk' : ''}` : ''; cs.className = 'chip' + (atRisk ? ' risk' : s > 0 ? ' hot' : '');
  $('chSparks').textContent = `${fmt(S.sparks)} sparks`;
  const f = weeklyShape(); $('weekly').textContent = `Shape of the week: ${SHAPES[f].name}. Worth x3 points.`;
  $('how').hidden = S.totals.games >= 3; howStart();
  $('bestM').textContent = S.best ? `Best: ${fmt(S.best)}` : 'Tip: draw big and in one go';
}
const goMenu = () => { clearTimeout(overTimer); overReady = false; $('gameOver').hidden = true; st = 'menu'; run = null; cards = []; fx = []; ink = []; demo = null; music.stop(); for (const o of ['over', 'paused', 'hs', 'goals']) $(o).hidden = true; $('hud').hidden = true; $('menu').hidden = false; renderMenu(); };
$('play').onclick = () => start('endless');
$('again').onclick = () => start(lastMode.id, lastMode.opts);
$('menuBtn').onclick = goMenu;
const pause = () => { if (st !== 'play') return; st = 'pause'; music.pause(); $('quit').textContent = run.zen ? 'End run' : 'Quit to menu'; $('paused').hidden = false; ev('game_pause', { level: run.level, score: run.score }); };
$('pause').onclick = pause;
$('resume').onclick = () => { st = 'play'; $('paused').hidden = true; last = performance.now(); music.resume(); ev('game_resume', { level: run.level }); };
$('restart').onclick = () => { $('paused').hidden = true; start(lastMode.id, lastMode.opts); };
$('quit').onclick = () => { $('paused').hidden = true; if (run.zen && run.cleared) { st = 'play'; endRun('quit'); } else goMenu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('mute').onclick = () => { S.muted = !S.muted; if (master) master.gain.value = S.muted ? 0 : 1; syncDock(); save(); };
$('music').onclick = () => { S.musicOff = !S.musicOff; music.mute(S.musicOff); syncDock(); save(); ev('music_toggle', { on: S.musicOff ? 0 : 1 }); };
$('lights').onclick = () => { S.lightsOff = !S.lightsOff; syncDock(); save(); ev('lights_toggle', { on: S.lightsOff ? 0 : 1 }); };
function syncDock() {
  $('mute').classList.toggle('off', S.muted);
  for (const [id, off] of [['music', S.musicOff], ['lights', S.lightsOff]]) { const b = $(id); b.classList.toggle('off', off); b.setAttribute('aria-pressed', String(!off)); }
}
// start fetching the track on the first touch so it is ready by the time Play is pressed
addEventListener('pointerdown', () => music.warm(), { once: true, capture: true });
document.addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA/.test((e.target || {}).tagName || '');
  if (st === 'over' && overReady && !typing && (e.key === 'Enter' || e.key === ' ' || e.key === 'r' || e.key === 'R') && $('hs').hidden) { e.preventDefault(); start(lastMode.id, lastMode.opts); }
  else if (st === 'play' && (e.key === 'Escape' || e.key === 'p')) pause();
});
document.querySelectorAll('.coffee').forEach((a) => a.addEventListener('click', () => ev('coffee_click', { placement: a.closest('#over') ? 'game_over' : 'menu', value: 5, currency: 'USD' })));
document.querySelectorAll('.badge a.bimg').forEach((a) => a.addEventListener('click', () => ev('badge_click')));

/* ---------- PWA: install + reminders ---------- */
let deferredInstall = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (!isStandalone()) $('instBtn').hidden = false; });
addEventListener('appinstalled', () => { deferredInstall = null; $('instBtn').hidden = $('instBtn2').hidden = true; ev('pwa_installed'); });
async function doInstall() { if (!deferredInstall) return; deferredInstall.prompt(); const r = await deferredInstall.userChoice; ev('pwa_install_choice', { outcome: r.outcome }); deferredInstall = null; $('instBtn').hidden = $('instBtn2').hidden = true; }
$('instBtn').onclick = doInstall; $('instBtn2').onclick = doInstall;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !isStandalone();
if (isIOS) { $('instBtn').hidden = false; $('instBtn').textContent = 'Add to Home Screen'; $('instBtn').onclick = () => toast('Tap Share, then Add to Home Screen', true); }
$('remBtn').onclick = async () => {
  try {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) throw 0;
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) { toast('Reminders need Chrome on Android with the app installed'); return; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Notifications are off'); return; }
    await reg.periodicSync.register('shaperush-daily', { minInterval: 24 * 3600 * 1000 }); toast('Daily reminder on', true); ev('reminder_on');
  } catch (e) { toast('Reminders need Chrome on Android with the app installed'); }
};
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

/* ---------- URL params: friends code, challenge, daily shortcut ---------- */
(function params() {
  const q = new URLSearchParams(location.search);
  if (/[?&]thanks=coffee/.test(location.search)) { ev('coffee_return'); toast('Thanks for the coffee!'); }
  const seed = parseInt(q.get('seed') || '', 36);
  if (Number.isFinite(seed) && (q.get('seed') || '').length <= 8) {
    const beat = Math.min(10_000_000, Math.max(0, parseInt(q.get('beat') || '0', 10) || 0)), from = (q.get('from') || '').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 12), timed = q.get('m') === 'd', week = parseInt(q.get('w') || '', 36);
    const n = $('chal'); n.hidden = false; n.textContent = beat ? `${from || 'A friend'} scored ${fmt(beat)} on these shapes. Beat it.` : 'A friend sent you a challenge. Same shapes, your best run.';
    const b = h('button', { class: 'go gold', style: 'margin-bottom:10px', onclick: () => start('challenge', { seed: seed >>> 0, beat, from, timed, week }) }, 'Accept challenge'); n.after(b); ev('challenge_view');
  }
  if (location.search) history.replaceState(null, '', '/');
})();

/* ---------- boot ---------- */
applyTheme(); resize(); syncDock(); renderMenu();
requestAnimationFrame(frame);
if (location.hostname === 'localhost') window.__shaperush = { get S() { return S; }, start, get run() { return run; }, get cards() { return cards; }, hit, endRun, hud, makeGen, rng, finish }; // dev hook for tests
})();
