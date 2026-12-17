/* Shape Recall sound effects, all made in Web Audio (no files): paper, pencil, red pen, eraser, clock.
   RecallSfx.init(ac) once, then RecallSfx.<name>(). setOn(bool) saves the choice. */
(() => {
'use strict';
let ac = null, out = null, noise = null, on = true, scratch = null;
try { on = localStorage.getItem('shaperecall-sfx') !== 'off'; } catch (e) {}

function init(ctx) {
  if (!ctx || ac === ctx) return;
  ac = ctx;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
  out = ac.createGain(); out.gain.value = on ? .9 : 0; out.connect(comp);
  const len = ac.sampleRate * 2; noise = ac.createBuffer(1, len, ac.sampleRate);
  const d = noise.getChannelData(0); let b = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = .97 * b + .03 * w; d[i] = w * .6 + b * 3; } // grainy, a little pink
}
const ok = () => ac && on && ac.state !== 'closed';
const now = () => ac.currentTime;

function hiss(t, dur, vol, type, f0, f1, q = 1, rate = 1) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.playbackRate.value = rate;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 3.2, t + Math.min(.02, dur * .25)); // band-passed noise is quiet, so lift it g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
}
function tone(t, freq, dur, vol, type = 'sine', bend = 1) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * bend, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
}
// a soft wooden mallet: sine plus a quick overtone
const mallet = (t, f, v = .16) => { tone(t, f, .45, v); tone(t, f * 4, .08, v * .25); };

window.RecallSfx = {
  init,
  get on() { return on; },
  setOn(v) {
    on = !!v; try { localStorage.setItem('shaperecall-sfx', on ? 'on' : 'off'); } catch (e) {}
    if (out) out.gain.setTargetAtTime(on ? .9 : 0, now(), .02);
    if (!on) this.pencilUp();
  },
  tap() { if (!ok()) return; const t = now(); tone(t, 1400, .03, .14, 'triangle', .6); hiss(t, .025, .05, 'highpass', 3000, 3000); },
  // new card lands on the desk
  deal() { if (!ok()) return; const t = now(); hiss(t, .22, .16, 'bandpass', 900, 2600, .8); tone(t + .17, 120, .12, .12, 'sine', .6); },
  // card turns over: a paper flick then a light tap
  flip() { if (!ok()) return; const t = now(); hiss(t, .16, .22, 'bandpass', 2400, 700, 1.1, 1.3); hiss(t + .14, .05, .12, 'lowpass', 1500, 400); tone(t + .15, 180, .07, .08, 'sine', .7); },
  // clock ticks for the last seconds of the timer; the final one is higher
  tick(last) { if (!ok()) return; const t = now(); tone(t, last ? 1760 : 1320, .05, .2, 'square', .9); hiss(t, .02, .06, 'highpass', 4000, 4000); },
  // pencil on paper: a loop whose loudness follows how fast you move
  pencilDown() {
    if (!ok() || scratch) return;
    const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), bp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; s.playbackRate.value = 1.6;
    hp.type = 'highpass'; hp.frequency.value = 1800; bp.type = 'peaking'; bp.frequency.value = 4200; bp.gain.value = 6;
    g.gain.value = 0; s.connect(hp).connect(bp).connect(g).connect(out); s.start(now(), Math.random());
    scratch = { s, g, bp };
  },
  pencilMove(speed) { // speed in card-widths per second
    if (!scratch) return; const v = Math.min(.16, speed * .09), t = now();
    scratch.g.gain.setTargetAtTime(v, t, .02); scratch.bp.frequency.setTargetAtTime(3400 + Math.min(2000, speed * 900), t, .05);
  },
  pencilUp() {
    if (!scratch) return; const { s, g } = scratch; scratch = null;
    try { g.gain.setTargetAtTime(0, now(), .03); s.stop(now() + .2); } catch (e) {}
  },
  // eraser rub for Clear
  erase() { if (!ok()) return; const t = now(); for (let i = 0; i < 3; i++) hiss(t + i * .07, .08, .14, 'bandpass', 700, 500, 1.5, .7); },
  // red-pen tick swish, then a rising mallet pair that climbs with the combo
  pass(combo) {
    if (!ok()) return; const t = now(), step = Math.min(combo - 1, 7);
    hiss(t, .09, .14, 'bandpass', 2000, 5000, 1.4); hiss(t + .09, .14, .16, 'bandpass', 2500, 7000, 1.4);
    const base = 523.25 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][step] / 12);
    mallet(t + .18, base); mallet(t + .3, base * 1.5);
  },
  // two scribbled strokes of a cross and a dull thud
  fail() {
    if (!ok()) return; const t = now();
    hiss(t, .12, .16, 'bandpass', 4000, 1500, 1.4); hiss(t + .15, .12, .16, 'bandpass', 4000, 1500, 1.4);
    tone(t + .28, 196, .35, .14, 'triangle', .85); tone(t + .28, 98, .4, .12, 'sine', .9);
  },
  lifeLost() { if (!ok()) return; tone(now() + .5, 330, .25, .06, 'sine', .5); },
  over(best) {
    if (!ok()) return; const t = now() + .1;
    if (best) [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => mallet(t + i * .12, f, .14));
    else [392, 349.23, 293.66].forEach((f, i) => mallet(t + i * .18, f, .13));
  },
  saved() { if (!ok()) return; const t = now(); mallet(t, 783.99, .12); mallet(t + .1, 1174.66, .1); },
};
})();
