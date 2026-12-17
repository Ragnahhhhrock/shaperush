/* Shape Recall music: a soft lo-fi loop made in Web Audio, so there's no file to download.
   Rhodes-like chords, a round bass, brushed drums and a few pencil-plink notes.
   RecallMusic.start(ac) / stop() / pause() / resume() / setOn(bool) / setTense(bool) */
(() => {
'use strict';
const BPM = 82, STEP = 60 / BPM / 4;           // 16th-note length
const SWING = .18;                              // late off-beat 16ths for a lazy feel
// Fmaj7 - Em7 - Dm7 - Cmaj7(add9), one bar each, as MIDI notes
const CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 55, 59, 62]];
const BASS = [41, 40, 38, 36];
const SCALE = [72, 74, 76, 79, 81, 84];          // C major pentatonic for the plinks
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

let ac = null, out = null, bus = null, noise = null, timer = 0, step = 0, nextT = 0, on = true, tense = false, running = false;
try { on = localStorage.getItem('shaperecall-music') !== 'off'; } catch (e) {}

function setup(ctx) {
  if (ac === ctx) return;
  ac = ctx;
  out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = .3; lp.connect(out);
  bus = lp;
  const len = ac.sampleRate; noise = ac.createBuffer(1, len, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  // vinyl: a quiet hiss bed plus a crackle loop of random dust pops
  const bed = ac.createBufferSource(), bf = ac.createBiquadFilter(), bg = ac.createGain();
  bed.buffer = noise; bed.loop = true; bf.type = 'bandpass'; bf.frequency.value = 5000; bf.Q.value = .4; bg.gain.value = .012;
  bed.connect(bf).connect(bg).connect(out); bed.start();
  const cl = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), c = cl.getChannelData(0);
  for (let i = 0; i < c.length; i++) if (Math.random() < .0009) { const a = (Math.random() * .7 + .3) * (Math.random() < .1 ? 1 : .35); for (let k = 0; k < 40 && i + k < c.length; k++) c[i + k] += a * Math.exp(-k / 6) * (k % 2 ? -1 : 1); }
  const crk = ac.createBufferSource(), cf = ac.createBiquadFilter(), cg = ac.createGain();
  crk.buffer = cl; crk.loop = true; cf.type = 'highpass'; cf.frequency.value = 1200; cg.gain.value = .09;
  crk.connect(cf).connect(cg).connect(out); crk.start();
}
// tape wow: a slow wobble in pitch, in cents
const wow = t => 9 * Math.sin(t * 2 * Math.PI * .45) + 3 * Math.sin(t * 2 * Math.PI * 1.7);

function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }

function keys(t, notes, dur) {
  for (const n of notes) for (const det of [-4, 5]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = hz(n); o.detune.setValueAtTime(det + wow(t), t); o.detune.linearRampToValueAtTime(det + wow(t + dur), t + dur);
    env(g, t, .02, .028, dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .1);
  }
}
function bass(t, n, dur) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = hz(n - 12);
  env(g, t, .01, .22, dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .05);
}
function kick(t) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
  env(g, t, .003, .32, .22); o.connect(g).connect(out); o.start(t); o.stop(t + .3);
}
function hiss(t, vol, dur, type, freq) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .4;
  f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 1.2 : .7;
  env(g, t, .002, vol, dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
function plink(t, n) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = hz(n); o.detune.value = wow(t);
  env(g, t, .004, .05, .5); o.connect(g).connect(bus); o.start(t); o.stop(t + .6);
}

function play(i, t) {
  const s16 = i % 16, bar = Math.floor(i / 16) % 4, barDur = STEP * 16;
  if (s16 === 0) { keys(t, CHORDS[bar], barDur * .95); bass(t, BASS[bar], STEP * 6); }
  if (s16 === 10) bass(t, BASS[bar] + (bar === 3 ? 7 : 0), STEP * 5);
  if (s16 === 0 || s16 === 7 || (s16 === 10 && bar % 2)) kick(t);
  if (s16 === 4 || s16 === 12) hiss(t, .08, .16, 'bandpass', 1800);           // brushed snare
  if (s16 % 4 === 2) hiss(t, .03, .05, 'highpass', 7000);                       // hat
  if (tense && s16 % 2 === 1) hiss(t, .018, .035, 'highpass', 9000);            // shaker while drawing
  if ((s16 === 6 || s16 === 14) && Math.random() < .35) plink(t, SCALE[Math.random() * SCALE.length | 0]);
}

function tick() {
  while (nextT < ac.currentTime + .15) {
    play(step, nextT + (step % 2 ? STEP * SWING : 0));
    nextT += STEP; step++;
  }
}

function fade(to, sec) {
  if (!out) return; const t = ac.currentTime;
  out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(to, t + sec);
}

window.RecallMusic = {
  get on() { return on; },
  get running() { return running; },
  start(ctx) {
    if (!ctx) return; setup(ctx); tense = false;
    if (running && timer) return; // already playing: carry on without a restart
    running = true; step = 0;
    nextT = ac.currentTime + .08; clearInterval(timer);
    if (on) { timer = setInterval(tick, 30); fade(.55, .6); }
  },
  stop() { running = false; clearInterval(timer); timer = 0; fade(0, .5); },
  pause() { clearInterval(timer); timer = 0; fade(0, .15); },
  resume() { if (!running || !on || !ac) return; nextT = ac.currentTime + .08; clearInterval(timer); timer = setInterval(tick, 30); fade(.55, .3); },
  setOn(v) {
    on = !!v; try { localStorage.setItem('shaperecall-music', on ? 'on' : 'off'); } catch (e) {}
    if (!on) { clearInterval(timer); timer = 0; fade(0, .2); }
    else if (ac) { running = false; this.start(ac); }
  },
  setTense(v) { tense = !!v; },
};
})();
