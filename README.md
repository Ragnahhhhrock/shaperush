# Shape Rush

Draw the shape before the card lands. A mobile-first browser game.

Live at https://shaperush.me

[![Part of 30 Products 30 Days](https://shaperush.me/badge.svg)](https://30products30days.com)

## Shape Recall (separate game, `/recall/`)

Memorise a card of 1 to 3 shapes, watch it flip blank, then draw it from memory before the timer ends. Every shape is judged on its own and must be a roughly acceptable match.

- Lives in `public/recall/` with its own page, icons, manifest and share image. Uses the same design system and fonts as Shape Rush.
- `judge.js` holds the shape library and judge (one-to-one point matching per shape). It also runs in Node.
- Unlisted until its launch day: the page is `noindex`, not linked from Shape Rush and not in `sitemap.xml`. On launch day flip the robots meta in `recall/index.html` and add `/recall/` to the sitemap.
- No analytics ID yet. Game events go through `gtag` if a Google tag is added to the page.
