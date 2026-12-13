"""Analyse a track into a light-show map: beats, band onsets and 30 fps band envelopes.
usage: analyze_audio.py in.mp3 out.json"""
import json, subprocess, sys
import numpy as np
from scipy.signal import stft, find_peaks

src, dst = sys.argv[1], sys.argv[2]
SR = 22050
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
y = np.frombuffer(raw, dtype=np.float32)
dur = len(y) / SR
HOP = 512
f, t, Z = stft(y, SR, nperseg=2048, noverlap=2048 - HOP, boundary=None, padded=False)
M = np.abs(Z)
fps = SR / HOP
TOFF = 1024 / SR  # an STFT frame is centred 1024 samples after its first sample
bands = {'low': (30, 150), 'mid': (150, 2000), 'high': (2000, 9000)}
env, flux = {}, {}
for k, (a, b) in bands.items():
    sel = (f >= a) & (f < b)
    e = np.sqrt((M[sel] ** 2).mean(axis=0))
    env[k] = e
    d = np.diff(np.log1p(20 * M[sel]), axis=1, prepend=np.log1p(20 * M[sel][:, :1]))
    flux[k] = np.maximum(d, 0).sum(axis=0)

def peaks(x, min_gap_s, rel=0.35):
    x = (x - np.median(x)) / (np.percentile(x, 99) - np.median(x) + 1e-9)
    p, _ = find_peaks(x, height=rel, distance=max(1, int(min_gap_s * fps)))
    return p / fps + TOFF, x[p]

# tempo + phase: fold band onsets onto candidate periods and keep the sharpest (circular statistics)
on_all = np.sort(np.concatenate([peaks(flux['low'], 0.18, 0.45)[0], peaks(flux['mid'], 0.18, 0.55)[0]]))
cand = []
for b in np.arange(80, 180, 0.02):
    ph = (on_all % (60 / b)) / (60 / b) * 2 * np.pi
    z = np.exp(1j * ph).mean()
    cand.append((abs(z), b, (np.angle(z) % (2 * np.pi)) / (2 * np.pi) * (60 / b)))
cand.sort(reverse=True)
_, bpm, phase = cand[0]
period = 60 / bpm
print('bpm', round(bpm, 2), 'phase', round(phase, 3), 'dur', round(dur, 2))
grid = np.arange(phase % period, dur, period)
# bar start: which of the 4 beat positions carries the most low-band energy
li = np.clip(((grid - TOFF) * fps).astype(int), 0, len(flux['low']) - 1)
lowv = flux['low'][li]
bar_pos = int(np.argmax([lowv[i::4].sum() for i in range(4)]))
print('downbeat slot', bar_pos)

kicks, kv = peaks(flux['low'], 0.18, 0.45)
snares, sv = peaks(flux['mid'], 0.18, 0.55)
hats, hv = peaks(flux['high'], 0.09, 0.6)
print('kicks', len(kicks), 'snares', len(snares), 'hats', len(hats))
# how steady is the beat? mean distance from kicks to nearest grid beat
dgrid = np.abs((on_all[:, None] - grid[None, :])).min(axis=1)
print('onset to grid median ms', round(float(np.median(dgrid)) * 1000, 1), 'p90', round(float(np.percentile(dgrid, 90)) * 1000, 1))

# 30 fps envelopes, normalised per band to 0..255 (99th percentile = 255), light smoothing
OUT_FPS = 30
n = int(dur * OUT_FPS) + 1
tt = np.arange(n) / OUT_FPS
def resamp(x):
    return np.interp(tt, np.arange(len(x)) / fps + TOFF, x)
out = {}
for k in bands:
    e = resamp(env[k]); e = e / (np.percentile(e, 99) + 1e-9)
    out[k] = np.clip(e * 255, 0, 255).astype(int).tolist()
# overall intensity (section energy), slow, 0..255
tot = sum(resamp(env[k]) / (np.percentile(env[k], 99) + 1e-9) for k in bands) / 3
kern = np.ones(OUT_FPS * 4) / (OUT_FPS * 4)
sec = np.convolve(tot, kern, 'same'); sec = (sec - sec.min()) / (sec.max() - sec.min() + 1e-9)
out['sec'] = np.clip(sec * 255, 0, 255).astype(int).tolist()
# equalizer: 16 log-spaced bands (40 Hz to 12 kHz), 30 fps, each band 0..255 (98th percentile = 255),
# packed frame by frame as base64 bytes: frame i, band b is byte i * SPEC_N + b
import base64
SPEC_N = 16
edges = np.geomspace(40, 12000, SPEC_N + 1)
spec = np.zeros((n, SPEC_N))
for b in range(SPEC_N):
    sel = (f >= edges[b]) & (f < edges[b + 1])
    if not sel.any(): sel = np.argmin(np.abs(f - np.sqrt(edges[b] * edges[b + 1]))) == np.arange(len(f))
    e = np.log1p(30 * resamp(np.sqrt((M[sel] ** 2).mean(axis=0))) / (np.percentile(env['mid'], 99) + 1e-9))
    lo, hi = np.percentile(e, 8), np.percentile(e, 98)
    spec[:, b] = np.clip((e - lo) / (hi - lo + 1e-9), 0, 1)
spec_b64 = base64.b64encode((spec * 255).round().astype(np.uint8).tobytes()).decode()
r = lambda a: [round(float(v), 3) for v in a]
json.dump({'dur': round(dur, 3), 'bpm': round(float(bpm), 2), 'phase': round(float(phase), 3), 'barSlot': bar_pos, 'fps': OUT_FPS,
           'kick': r(kicks), 'snare': r(snares), 'hat': r(hats), 'env': out, 'specN': SPEC_N, 'spec': spec_b64}, open(dst, 'w'), separators=(',', ':'))
# section energy summary every 15 s
for s in range(0, int(dur), 15):
    a, b = s * OUT_FPS, min(n, (s + 15) * OUT_FPS)
    print(f'{s:4d}s sec={np.mean(out["sec"][a:b]):5.0f} low={np.mean(out["low"][a:b]):5.0f} mid={np.mean(out["mid"][a:b]):5.0f} high={np.mean(out["high"][a:b]):5.0f}')
