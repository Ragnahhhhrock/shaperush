import asyncio
from playwright.async_api import async_playwright
CSS = '''
#th{position:fixed;inset:0;z-index:99999;overflow:hidden;background:#10042a;font-family:"Audiowide",sans-serif}
#th .bg{position:absolute;inset:-40px;background:url(/tbg.jpg) center/cover;filter:blur(14px) brightness(.55) saturate(1.3)}
#th .phone{position:absolute;background:url(/tbg.jpg) center/cover;border:5px solid #00e5ff;border-radius:22px;box-shadow:0 0 30px #00e5ff,0 0 80px rgba(255,45,149,.6)}
#th .big{color:#fff3fb;font-style:italic;line-height:1.02;text-shadow:0 0 8px #ff2d95,0 0 24px #ff2d95,4px 4px 0 #00e5ff}
#th .big em{font-style:italic;color:#ffd23d;text-shadow:0 0 8px #ff9a3c,0 0 24px #ff9a3c,4px 4px 0 #ff2d95}
#th .url{color:#c9fbff;text-shadow:0 0 10px #00e5ff;letter-spacing:.04em}
#th .logo{margin:0}
#th .logo,#th .logo *{animation:none!important;opacity:1!important}
'''
LAND = '''<div id="th"><div class="bg"></div>
<div class="phone" style="left:70px;top:40px;width:360px;height:640px;transform:rotate(-4deg)"></div>
<div style="position:absolute;left:480px;right:30px;top:50px;text-align:center"><div class="slot" style="transform:scale(1.25);transform-origin:top center"></div></div>
<div class="big" style="position:absolute;left:470px;right:20px;top:320px;text-align:center;font-size:74px">DRAW TO THE<br><em>DRUM &amp; BASS</em></div>
<div class="url" style="position:absolute;left:470px;right:20px;bottom:46px;text-align:center;font-size:34px">shaperush.me</div></div>'''
VERT = '''<div id="th"><div style="position:absolute;inset:0;background:url(/tbg.jpg) center/cover"></div>
<div style="position:absolute;left:0;right:0;top:0;height:46%;background:linear-gradient(#10042a 0%,rgba(16,4,42,.92) 55%,rgba(16,4,42,0))"></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:42%;background:linear-gradient(rgba(16,4,42,0),rgba(16,4,42,.9) 45%,#10042a)"></div>
<div style="position:absolute;left:0;right:0;top:60px;text-align:center"><div class="slot" style="transform:scale(1.15);transform-origin:top center"></div></div>
<div class="big" style="position:absolute;left:0;right:0;bottom:120px;text-align:center;font-size:42px;white-space:nowrap">DRAW TO THE<br><em>DRUM &amp; BASS</em></div>
<div class="url" style="position:absolute;left:0;right:0;bottom:56px;text-align:center;font-size:28px">shaperush.me</div></div>'''
async def make(pw, vw, vh, html, out):
    b = await pw.chromium.launch(); pg = await b.new_page(viewport={'width': vw, 'height': vh}, device_scale_factor=(1280 / vw if vw > vh else 1080 / vw))
    await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(1200)
    await pg.evaluate('''([css, html]) => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
      document.body.insertAdjacentHTML('beforeend', html); const l = document.querySelector('.panel .logo') || document.querySelector('.logo');
      document.querySelector('#th .slot').appendChild(l.cloneNode(true)); }''', [CSS, html])
    await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(500)
    await pg.screenshot(path=out, type='jpeg', quality=93); await b.close()
async def main():
    async with async_playwright() as pw:
        await make(pw, 1280, 720, LAND, 'Shape Rush YouTube thumbnail.jpg')
        await make(pw, 405, 720, VERT, 'Shape Rush Shorts cover.jpg')
SIDE = '''<div id="th" style="background:transparent">
<div style="position:absolute;left:0;width:620px;top:300px;text-align:center"><div class="slot" style="transform:scale(1.35);transform-origin:top center"></div></div>
<div class="big" style="position:absolute;right:0;width:620px;top:330px;text-align:center;font-size:64px">DRAW TO THE<br><em>DRUM &amp; BASS</em></div>
<div class="url" style="position:absolute;right:0;width:620px;top:560px;text-align:center;font-size:40px">shaperush.me</div>
<div class="url" style="position:absolute;right:0;width:620px;top:625px;text-align:center;font:700 26px Rajdhani,sans-serif;letter-spacing:.24em;color:#c9fbff">FREE · NO DOWNLOAD</div></div>'''
async def side():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(1200)
        await pg.evaluate('''([css, html]) => { const s = document.createElement('style'); s.textContent = css + 'html,body{background:transparent!important}body>*:not(#th){display:none!important}'; document.head.appendChild(s);
          document.body.insertAdjacentHTML('beforeend', html); document.querySelector('#th .slot').appendChild(document.querySelector('.logo').cloneNode(true)); }''', [CSS, SIDE])
        await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='side.png', omit_background=True); await b.close()
PORT = '''<div id="th" style="background:transparent">
<div style="position:absolute;left:0;right:0;top:22px;text-align:center"><div class="slot" style="transform:scale(.82);transform-origin:top center"></div></div>
<div style="position:absolute;left:79.5px;top:193px;width:240px;height:427px;border:3px solid #00e5ff;border-radius:14px;box-shadow:0 0 18px #00e5ff,0 0 44px rgba(255,45,149,.55)"></div>
<div class="big" style="position:absolute;left:0;right:0;top:640px;text-align:center;font-size:21px;white-space:nowrap">DRAW TO THE <em>DRUM &amp; BASS</em></div>
<div class="url" style="position:absolute;left:0;right:0;top:678px;text-align:center;font-size:21px">shaperush.me <span style="font:700 15px Rajdhani,sans-serif;letter-spacing:.2em;margin-left:8px">FREE · NO DOWNLOAD</span></div></div>'''
async def port():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await b.new_page(viewport={'width': 405, 'height': 720}, device_scale_factor=1080 / 405)
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(1200)
        await pg.evaluate('''([css, html]) => { const s = document.createElement('style'); s.textContent = css + 'html,body{background:transparent!important}body>*:not(#th){display:none!important}'; document.head.appendChild(s);
          document.body.insertAdjacentHTML('beforeend', html); document.querySelector('#th .slot').appendChild(document.querySelector('.logo').cloneNode(true)); }''', [CSS, PORT])
        await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='port.png', omit_background=True); await b.close()
import sys
asyncio.run(side() if 'side' in sys.argv else port() if 'port' in sys.argv else main())
