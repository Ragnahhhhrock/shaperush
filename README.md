# Shape Rush

Draw the shape before the card lands. A mobile-first browser game.

Live at https://shaperush.me

[![Part of 30 Products 30 Days](https://shaperush.me/badge.svg)](https://30products30days.com)

## Shape Recall (separate game, `/recall/`)

Memorise a card of 1 to 3 shapes, watch it flip blank, then draw it from memory before the timer ends. Every shape is judged on its own and must be a roughly acceptable match.

- Lives in `public/recall/` with its own page, icons, manifest and share image. Has its own Sketchbook look (see DESIGN.md) and its own share image, so it can launch on a different day.
- `judge.js` holds the shape library and judge (one-to-one point matching per shape). It also runs in Node.
- Indexable and listed in `sitemap.xml`.
- `tutorial.js` plays the looping how-to-play animation on the home screen (static frame for reduced motion).
- `music.js` is a procedural lo-fi loop made in Web Audio (no audio file), with vinyl crackle and tape wobble. It starts on the first tap (menu included) and a shaker layer comes in while you draw.
- `sfx.js` holds the sound effects, also made in Web Audio: card deal and flip, pencil scratch that follows drawing speed, eraser, clock ticks for the last 3 seconds, red-pen tick or cross, game over and new-best chimes. "Music" and "Sounds" toggles sit on the menu and pause panel, saved in `localStorage`. On iPhone the page asks for playback audio so the silent switch doesn't mute it (Safari 16.4+).
- Pause (II, or Esc/P) stops the card timer and music, with Resume or Quit to menu.
- Global Top 5 on the home screen from the same Worker and D1 database: `GET /api/recall/scores`, `POST /api/start` with `{mode:'recall'}`, then `POST /api/recall/scores`. Recall and Shape Rush tokens can't be used on each other's boards; scores are capped per passed round and by play time. Name entry appears at game over when a score makes the Top 5.
- No analytics ID yet. Game events go through `gtag` if a Google tag is added to the page.

## Features
- Modes: Endless, Daily Challenge (90 seconds, same shapes for everyone, UTC day), Zen (no lives), friend challenges by link.
- Combos and multipliers, accuracy tiers, power-ups, a weekly bonus shape.
- Retention: daily streaks, daily missions, trophies, sparks to unlock themes, trails and card skins.
- Boards: Daily, Weekly, All-time and Friends (shared code) on a Cloudflare Worker with D1.
- Sharing: result card image and text, challenge links.
- PWA: installable, offline shell, optional daily reminder (Chrome on Android, installed app only).

## Menu demo
The menu plays a silent demo behind the panel: cards fall and a ghost finger draws and clears them (`demoStep` in `game.js`). It touches no save data, score or analytics, and is skipped for `prefers-reduced-motion` (cards just drift).

## Music and light show
- `public/shape-rush-anthem.mp3` plays during every run (looped) and fades out at game over. The ♫ button (bottom right, always visible) turns it on or off and the choice is saved. FX in the HUD still controls sound effects only.
- `public/lightmap.json` is the track analysed offline: 132 BPM beat grid, kick/snare/hat onsets and 30 fps band energy. Between streaks the lights are a faint glow. A combo milestone (5, then every 10) triggers the full show for 6 to 14 seconds (strobes, sweeping laser fans, shooting bolts) locked to the audio clock, including after the loop point. A miss ends it. The ✦ button turns the lights off; they are also off for `prefers-reduced-motion`. Strobe flashes are capped at about 3 a second.
- Equalizer: LED bars stand on the horizon behind the cards during a run (bass in the middle, mirrored out to the edges, reflected on the floor) with falling peak caps. They read a 16-band, 30 fps spectrum baked into `lightmap.json` (`spec`, base64 bytes), so they match the track exactly with no audio analysis on the phone. They fall away on pause and game over and are off for `prefers-reduced-motion`.
- To change the track: `python3 tools/analyze_audio.py new.mp3 public/lightmap.json` (needs numpy, scipy, ffmpeg), then replace the mp3.
- Endless and untimed challenges ramp slowly so a typical run lasts about as long as the track (3:45); Daily (90 s) and Zen keep their original pacing. `node tools/difficulty-sim.js` runs the bot-player simulation used to pick `T_GAP` and `T_FALL` in `game.js`.

## Promo video
`tools/promo/` films the real game in headless Chromium at 1080x1920 with a stepped clock (music, lights and equalizer stay in sync) and a ghost player. Run `python3 prep.py` and serve `site/` on port 8765. The beat-cut edit: `raw.py` records menu, about 46 s of gameplay with a per-frame log, and the end card (`end.py` re-records just the end card), `supers.py` renders the captions, and `edit.py` cuts it all to the anthem's 132 BPM grid (zoom punches on kicks, flashes, RGB split, glitch, caption slams). Mux the anthem from 41.555 s. `film.py` is the older single-take version.

## Development
`npx wrangler dev` runs the Worker and static assets locally. The Worker creates and migrates its D1 tables on first request (see `ensureSchema` in `src/worker.js`); `schema.sql` mirrors the result.

