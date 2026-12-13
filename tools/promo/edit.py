import cv2, numpy as np, json, subprocess, os, random, sys
random.seed(4)
W, H, FPS = 1080, 1920, 30
PER = 60 / 132; DROP = 2.4; AUD0 = 41.555
beat = lambda k: DROP + k * PER
GP_END = beat(28); END = beat(36)
LM = json.load(open('/home/claude/shaperush/public/lightmap.json'))
KICKS = [k - AUD0 for k in LM['kick'] if AUD0 <= k <= AUD0 + END]
log = json.load(open('raw/play.json'))
NP = min(len(log), 1300)
rd = lambda d, i: cv2.imread(f'raw/{d}/{int(i):04d}.jpg')
SUP = [cv2.imread(f'supers/{n}.png', cv2.IMREAD_UNCHANGED) for n in range(5)]
WHITE = np.full((H, W, 3), 255, np.uint8)
TINT = {'pink': np.full((H, W, 3), (149, 45, 255), np.uint8), 'cyan': np.full((H, W, 3), (255, 229, 0), np.uint8)}
eo = lambda x: 1 - (1 - min(1, max(0, x))) ** 3

# ---- pick source moments: frames where a card is cleared (score jumps), in order
hits = [i for i in range(1, NP) if log[i][0] > log[i - 1][0]]
show = [i for i in range(NP) if log[i][2] > 0.6]
segs = []  # (t0, t1, src_start_frame, kind)
plan = [(2, k) for k in range(0, 12, 2)] + [(1, k) for k in range(12, 24)] + [(0.5, 24 + j * 0.5) for j in range(8)]
cur = 0
for L, k in plan:
    t0, t1 = beat(k), beat(k + L); dur = t1 - t0
    lead = {2: 0.5, 1: 0.27, 0.5: 0.1}[L]
    cand = [h for h in hits if h - lead * FPS >= cur]
    if L == 0.5 or not cand:  # quick stabs: frames with the laser show on
        cand2 = [s for s in show if s >= cur and s % 7 == 0] or [cur]
        src = cand2[0]
    else:
        src = int(cand[0] - lead * FPS)
    segs.append((t0, t1, src, L)); cur = src + int(dur * FPS) + (2 if L == 0.5 else 6)
    cur = min(cur, NP - int(dur * FPS) - 1)
print('hits', len(hits), 'last src', cur, '/', NP)
SUPS = [(0, 4, 0), (4, 8, 1), (8, 12, 2), (12, 18, 3), (20, 26, 4)]

def zoom(img, z, cx=W / 2, cy=H / 2, dx=0, dy=0):
    if abs(z - 1) < 1e-3 and not dx and not dy: return img
    M = np.float32([[z, 0, (1 - z) * cx + dx], [0, z, (1 - z) * cy + dy]])
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def split(img, d):
    d = int(round(d))
    if d <= 0: return img
    b, g, r = cv2.split(img)
    return cv2.merge([np.roll(b, -d, axis=1), g, np.roll(r, d, axis=1)])
def glitch(img, n):
    img = img.copy()
    for _ in range(n):
        y = random.randrange(0, H - 120); h = random.randrange(20, 120); img[y:y + h] = np.roll(img[y:y + h], random.randrange(-60, 60), axis=1)
    return img
def flash(img, a, c=WHITE):
    return img if a <= 0.01 else cv2.addWeighted(img, 1 - a, c, a, 0)
def band(img, a):
    if a <= 0: return img
    y0, y1 = int(H * 0.5 - 200), int(H * 0.5 + 200)
    if not hasattr(band, 'm'):
        x = np.abs(np.linspace(-1, 1, W)); m = np.clip((1 - x) / 0.25, 0, 1) * 0.62
        yv = np.abs(np.linspace(-1, 1, y1 - y0)); m = np.outer(np.clip((1 - yv) / 0.3, 0, 1), m)
        band.m = m[..., None]
    reg = img[y0:y1].astype(np.float32); img = img.copy()
    img[y0:y1] = (reg * (1 - band.m * a) + np.array([42, 4, 16], np.float32) * band.m * a).astype(np.uint8)
    return img
def sup(img, s, sc, a, d):
    h0, w0 = s.shape[:2]; w, h = int(w0 * sc), int(h0 * sc)
    if a <= 0.01 or w < 4: return img
    r = cv2.resize(s, (w, h), interpolation=cv2.INTER_LINEAR)
    if d > 0:
        r = r.copy(); r[..., 0] = np.roll(r[..., 0], -int(d), axis=1); r[..., 2] = np.roll(r[..., 2], int(d), axis=1)
    x0, y0 = W // 2 - w // 2, H // 2 - h // 2
    sx0, sy0 = max(0, -x0), max(0, -y0); x0c, y0c = max(0, x0), max(0, y0)
    x1c, y1c = min(W, x0 + w), min(H, y0 + h)
    r = r[sy0:sy0 + (y1c - y0c), sx0:sx0 + (x1c - x0c)]
    al = r[..., 3:4].astype(np.float32) / 255 * a
    img = img.copy(); reg = img[y0c:y1c, x0c:x1c].astype(np.float32)
    img[y0c:y1c, x0c:x1c] = (reg * (1 - al) + r[..., :3].astype(np.float32) * al).astype(np.uint8)
    return img
def kickamt(t):
    a = 0
    for k in KICKS:
        if 0 <= t - k < 0.18: a = max(a, 1 - (t - k) / 0.18)
    return a

ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', 'edit.tmp.mp4'], stdin=subprocess.PIPE)
N = int(round(END * FPS)); only = [int(x) for x in sys.argv[1:]]
for f in range(N):
    if only and f not in only: continue
    t = f / FPS
    if t < DROP:  # intro: logo push, punch to the Play tap, build into the drop
        img = rd('menu', min(83, f))
        if t < beat(-3): img = zoom(img, 1.0 + 0.16 * t / beat(-3), W / 2, H * 0.2)
        elif t < beat(-1): u = (t - beat(-3)); img = zoom(img, 1.0 + 0.22 * (1 - eo(u / 0.2)) + 0.05 * u, W / 2, H * 0.66)
        else:
            u = (t - beat(-1)) / (DROP - beat(-1)); img = zoom(img, 1.0 + 0.6 * u ** 2, W / 2, H * 0.66)
            img = split(img, 30 * u); img = glitch(img, int(10 * u)); img = flash(img, 0.7 * u ** 2)
        k = kickamt(t); img = zoom(img, 1 + 0.04 * k)
    elif t < GP_END:
        s = next(x for x in segs if x[0] <= t < x[1]); t0, t1, src, L = s; u = t - t0
        img = rd('play', min(NP - 1, src + int(round(u * FPS))))
        si = segs.index(s); base = 1.0 + (0.07 * u / (t1 - t0) if si % 2 else 0.07 * (1 - u / (t1 - t0)))
        pun = (0.22 if L == 0.5 else 0.16) * (1 - eo(u / 0.2)); k = kickamt(t)
        sh = (L == 0.5) * 14
        img = zoom(img, base + pun + 0.035 * k, W / 2, H * 0.47, random.uniform(-sh, sh), random.uniform(-sh, sh))
        img = split(img, (16 if L < 2 else 10) * (1 - eo(u / 0.14)) + 5 * k)
        if u < 2 / FPS: img = glitch(img, 6 if L == 0.5 else 3)
        if si == 0: img = flash(img, max(0, 1 - u / 0.3))
        elif L == 0.5: img = flash(img, 0.28 * max(0, 1 - u / 0.12), TINT['pink' if si % 2 else 'cyan'])
        elif si % 2 == 0: img = flash(img, 0.3 * max(0, 1 - u / 0.1))
        # supers
        for b0, b1, n in SUPS:
            if beat(b0) <= t < beat(b1):
                v = t - beat(b0); left = beat(b1) - t
                sc = 1.0 + 0.55 * (1 - eo(v / 0.13)) - 0.1 * (1 - eo(left / 0.1)) + 0.03 * k
                a = min(eo(v / 0.07), eo(left / 0.08)); img = band(img, a); img = sup(img, SUP[n], sc, a, 18 * (1 - eo(v / 0.15)))
    else:  # end card slam
        u = t - GP_END; img = rd('end', min(119, int(u * FPS)))
        k = kickamt(t); img = zoom(img, 1.0 + 0.45 * (1 - eo(u / 0.35)) + 0.03 * k, W / 2, H * 0.45)
        img = split(img, 24 * (1 - eo(u / 0.25)) + 4 * k)
        if u < 2 / FPS: img = glitch(img, 8)
        img = flash(img, max(0, 1 - u / 0.35))
    if only: cv2.imwrite(f'ed_{f}.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 85]); continue
    ff.stdin.write(img.tobytes())
ff.stdin.close(); ff.wait()
if not only: os.replace('edit.tmp.mp4', 'edit.mp4'); print('frames', N, 'dur', N / FPS)
