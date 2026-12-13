import asyncio, os, shutil
from playwright.async_api import async_playwright
shutil.rmtree('raw/end', ignore_errors=True); os.makedirs('raw/end')
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page(viewport={'width': 405, 'height': 720}, device_scale_factor=1080 / 405)
        await pg.add_init_script(path='clock.js')
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(1500)
        await pg.evaluate(open('overlay.js').read())
        step = lambda: pg.evaluate('__bot(1/30); __step(1000/30)')
        for _ in range(30): await step()
        await pg.evaluate('__G.music.warm(); __G.start("endless")')
        for _ in range(30 * 70):
            await step()
            if await pg.evaluate('__G.run.combo >= 12 && !window.__B.g'): break
        await pg.evaluate('__G.music.t0 = performance.now() - 58000; __G.lights.reset(); document.getElementById("hud").hidden = true')
        for i in range(120):
            await pg.evaluate(f'__ov.end(1, {min(1, i / 120)})'); await step()
            open(f'raw/end/{i:04d}.jpg', 'wb').write(await pg.screenshot(type='jpeg', quality=92))
        print(await pg.evaluate('[__G.st, __G.run.lives]')); await b.close()
asyncio.run(main())
