"""Copy public/ to tools/promo/site and add the filming hooks (a ghost player, quick pacing, a handle on game state).
usage (from tools/promo): python3 prep.py && (cd site && python3 -m http.server 8765 &) && python3 film.py"""
import shutil, os
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, 'site')
shutil.rmtree(site, ignore_errors=True); shutil.copytree(os.path.join(here, '..', '..', 'public'), site)
bot = open(os.path.join(here, 'bot.js')).read()
p = os.path.join(site, 'game.js'); g = open(p).read()
a = 'requestAnimationFrame(frame);\nif (location.hostname'
g = g.replace(a, bot + "window.__G = { start, music, lights, get run() { return run; }, get st() { return st; }, get cards() { return cards; }, get H() { return H; } };\n" + a)
g = g.replace("const tuned = id !== 'zen' && !m.timed;", 'const tuned = false;')  # original, quicker pacing
open(p, 'w').write(g)
