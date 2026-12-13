import asyncio, subprocess, os, sys
from playwright.async_api import async_playwright
FPS = 30; X = 43.955; LAT = 0.06
A_N, B_N, C_N = 72, 390, 123
CAPS = [(0.2, 3.1, 'Cards fall', 'to the beat'), (3.3, 6.3, 'Draw the shape', 'any size, anywhere'), (6.5, 9.5, 'Before it lands', 'miss three and you\'re out'), (9.7, 13.0, 'Chain combos', 'and light up the show')]
ONLY = sys.argv[1] if len(sys.argv) > 1 else None   # "stills" draws a few frames only
def enc(name):
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', str(FPS), name + '.tmp.mp4'], stdin=subprocess.PIPE)
def done(p, name):
    p.stdin.close(); assert p.wait() == 0; os.replace(name + '.tmp.mp4', name + '.mp4')
def ease(x): return 1 - (1 - max(0, min(1, x))) ** 3
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page(viewport={'width': 405, 'height': 720}, device_scale_factor=1080 / 405)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script(path='clock.js')
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(1500)
        await pg.evaluate(open('overlay.js').read())
        step = lambda: pg.evaluate('__bot(1/30); __step(1000/30)')
        shot = lambda: pg.screenshot(type='jpeg', quality=92)
        for _ in range(75): await step()
        # A: menu, tap on Play
        p = None if ONLY else enc('A')
        for i in range(A_N):
            v = i / FPS; tp = (v - 1.55) / 0.6
            await pg.evaluate(f'__ov.tap({tp if 0 <= tp <= 1 else 0})')
            await step()
            if p: p.stdin.write(await shot())
            elif i == 60: open('still_A.jpg', 'wb').write(await shot())
        if p: done(p, 'A')
        await pg.evaluate('__ov.tap(0); __G.music.warm(); __G.start("endless")')
        for _ in range(30 * 70):  # off-camera warm-up: play until the combo is 8
            await step()
            if await pg.evaluate('__G.run.combo >= 8 && !window.__B.g'): break
        print('pre-roll', await pg.evaluate('[__G.run.gt, __G.run.combo, __G.run.level]'))
        await pg.evaluate(f'__G.music.t0 = performance.now() - {(X + LAT) * 1000}; __G.lights.reset()')
        # B: gameplay with captions
        p = None if ONLY else enc('B')
        for i in range(B_N):
            v = i / FPS; t, s, a, dy = '', '', 0, 0
            for (t0, t1, tt, ss) in CAPS:
                if t0 <= v <= t1: t, s = tt, ss; a = min(ease((v - t0) / 0.25), ease((t1 - v) / 0.2)); dy = (1 - ease((v - t0) / 0.3)) * 18
            await pg.evaluate(f'__ov.cap({t!r}, {s!r}, {a}, {dy})')
            await step()
            if p: p.stdin.write(await shot())
            elif i in (60, 150, 250, 330): open(f'still_B{i}.jpg', 'wb').write(await shot())
        if p: done(p, 'B')
        print('show', await pg.evaluate('[__G.run.combo, __G.lights.showK]'))
        # C: end card over the live scene
        await pg.evaluate('__ov.cap("", "", 0, 0); document.getElementById("hud").hidden = true')
        p = None if ONLY else enc('C')
        for i in range(C_N):
            v = i / FPS
            await pg.evaluate(f'__ov.end({ease(v / 0.45)}, {min(1, v / 4)})')
            await step()
            if p: p.stdin.write(await shot())
            elif i == 60: open('still_C.jpg', 'wb').write(await shot())
        if p: done(p, 'C')
        print('errors', errs); await b.close()
asyncio.run(main())
