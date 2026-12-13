import asyncio, json, os
from playwright.async_api import async_playwright
X = 43.955 - 2.4 + 2.4; LAT = 0.06  # gameplay track time starts at the drop
os.makedirs('raw/menu', exist_ok=True); os.makedirs('raw/play', exist_ok=True); os.makedirs('raw/end', exist_ok=True)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page(viewport={'width': 405, 'height': 720}, device_scale_factor=1080 / 405)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script(path='clock.js')
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(1500)
        await pg.evaluate(open('overlay.js').read())
        step = lambda: pg.evaluate('__bot(1/30); __step(1000/30)')
        async def shot(path): open(path, 'wb').write(await pg.screenshot(type='jpeg', quality=92))
        for _ in range(75): await step()
        for i in range(84):
            tp = (i / 30 - 1.75) / 0.6
            await pg.evaluate(f'__ov.tap({tp if 0 <= tp <= 1 else 0})'); await step(); await shot(f'raw/menu/{i:04d}.jpg')
        await pg.evaluate('__ov.tap(0); __G.music.warm(); __G.start("endless")')
        for _ in range(30 * 70):
            await step()
            if await pg.evaluate('__G.run.combo >= 8 && !window.__B.g'): break
        await pg.evaluate(f'__G.music.t0 = performance.now() - {(X + LAT) * 1000}; __G.lights.reset()')
        log = []
        for i in range(1380):
            await step()
            log.append(await pg.evaluate('[__G.run.score, __G.run.combo, +__G.lights.showK.toFixed(2), __G.run.level, __G.cards.length, __G.st]'))
            await shot(f'raw/play/{i:04d}.jpg')
        json.dump(log, open('raw/play.json', 'w'))
        await pg.evaluate('document.getElementById("hud").hidden = true')
        for i in range(120):
            await pg.evaluate(f'__ov.end(1, {min(1, i / 120)})'); await step(); await shot(f'raw/end/{i:04d}.jpg')
        print('errors', errs, 'last', log[-1]); await b.close()
asyncio.run(main())
