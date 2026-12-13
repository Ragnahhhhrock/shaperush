import asyncio
from playwright.async_api import async_playwright
S = [('Cards fall', 'to the beat'), ('Draw the shape', 'any size, anywhere'), ('Before it lands', "miss three and you're out"), ('Chain combos', 'light up the show'), ('Can you keep up?', 'it only gets faster')]
CSS = '''<style>@font-face{font-family:A;src:url(/fonts/audiowide-latin-400-normal.woff2)}@font-face{font-family:R;font-weight:700;src:url(/fonts/rajdhani-latin-700-normal.woff2)}
html,body{margin:0;background:transparent}#c{width:405px;padding:26px 0;text-align:center}
b{display:block;font:400 38px/1.05 A;font-style:italic;letter-spacing:.02em;color:#fff3fb;text-shadow:0 0 6px #ff2d95,0 0 18px #ff2d95,0 0 34px #ff2d95,3px 3px 0 #00e5ff}
i{display:block;font:700 20px R;font-style:normal;letter-spacing:.24em;text-transform:uppercase;color:#c9fbff;text-shadow:0 0 8px #00e5ff,0 0 16px #00e5ff;margin-top:10px}</style>'''
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await b.new_page(viewport={'width': 405, 'height': 300}, device_scale_factor=1080 / 405)
        await pg.goto('http://localhost:8765/404.html')
        for n, (t, s) in enumerate(S):
            await pg.set_content(CSS + f'<div id="c"><b>{t}</b><i>{s}</i></div>'); await pg.wait_for_timeout(300)
            await pg.evaluate('document.fonts.ready')
            await pg.locator('#c').screenshot(path=f'supers/{n}.png', omit_background=True)
        await b.close()
asyncio.run(main())
