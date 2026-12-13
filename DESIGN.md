# Shape Rush design system: Synthwave

Voice: quick, bright, arcade-clear. Short sentences, verbs first, no hype words.
Idea: an 80s synthwave night drive. A striped sunset sun sits on the horizon behind neon mountains, a pink grid floor rolls toward you, and cards fall down lanes onto a glowing hit line.

## Colour
| Token | CSS var | Hex | Use |
|---|---|---|---|
| bg | --bg | #10042a | Page, game stage, dark text on bright fills |
| card | --card | #1e0a42 | Cards, panels, upper sky |
| lane | --grid | #4a1a7a | Lane lines, hairlines, sky near the horizon |
| ink | --ink | #fff3fb | Primary text |
| soft | --soft | #c4a8e8 | Secondary text |
| pink | --red | #ff2d95 | Hit line, grid floor, mountain edges, danger, sun base |
| cyan | --blue | #00e5ff | Links, player ink, borders, secondary buttons |
| orange | --sun | #ff9a3c | Combo, success, sun middle |
| gold | --gold | #ffd23d | Power-up cards, weekly shape, new best, sun top |

Gradients:
- Sunset (`--sunset`): #ffd23d to #ff9a3c to #ff2d95, top to bottom. Primary buttons and the sun.
- Chrome (`--chrome`): sky blue to white, a hard dark-purple horizon at 50%, then magenta to peach. Panel titles and the "Shape" logo word.

Cards cycle cyan, pink and orange by shape. Never put coloured text on a coloured fill; use bg (#10042a) on bright fills.
Other unlockable themes (Sunset, Ice, Matrix) recolour the same scene from their own tokens.

## Type
- Display: Audiowide 400, for titles, scores and buttons. Panel titles are italic chrome. Self-hosted in /fonts.
- Script: Mr Dafoe 400, only for the "Rush" logo word, in pink neon. Self-hosted in /fonts.
- Body: Rajdhani 500 and 700, 19px base, 1.4 to 1.6 line height.
- Taglines: Audiowide, 13px caps with wide tracking, cyan glow.
- Sentence case everywhere else.

## Scene (game background, `buildScene` and `drawScene` in game.js)
- Horizon at 56% of the screen height. Sky: bg to card to lane to pink at the horizon, with faint stars.
- Sun: sunset gradient circle sitting on the horizon, with cut stripes that thicken toward the bottom, and a soft pink glow.
- Mountains: bg-coloured silhouettes with a 2px pink edge, low in the centre so the sun shows.
- Floor: pink perspective grid (glow pass then core line) rolling toward the player with game time; the beat brightens it. Haze at the horizon.
- Full brightness on the menu; dimmed 42% with bg during play so cards stay readable. Static for prefers-reduced-motion.
- Faint CRT scanlines sit over the whole page.

## Shape and spacing
- Cards: 6px radius, 2.5px coloured border, soft glow of the same colour (glow grows near the line).
- Panels: 14px radius, card-to-bg gradient, 2px cyan border, 1px pink outer ring, cyan and pink neon glow.
- Primary buttons: 10px radius, sunset gradient, 2px pale pink border, pink glow, bg text. Secondary buttons: transparent with cyan border and glow. 44px minimum tap target (58px for primary).
- Spacing steps: 4, 8, 12, 16, 24, 40.

## Components
Scene, hit line (4px pink with glow), lane lines (2px lane colour), shape card, HUD (lives, level, combo, score), panel, logo (chrome "Shape", neon script "Rush", cyan tagline; the script flickers on), primary button, 44px icon button, toast, footer badge.

## Brand assets
- App icon (`icon.svg`, `icon-192.png`, `icon-512.png`): rounded square (104 on 512), striped sunset sun on a pink grid horizon, circled by a hand-drawn cyan stroke with a gap at the top right, like a player drawing the circle.
- Apple touch icon (180px): the same icon full bleed; iOS rounds the corners.
- Favicon (`favicon.ico`, 16/32/48): simplified mark with no grid: sun, one pink horizon bar, thick cyan stroke.
- Share image (`og-image.png`, 1200x630, used for Open Graph and the Twitter large card): synthwave scene, chrome "SHAPE" with neon script "Rush" over the sun, a cyan circle card and an orange triangle card tilted either side, cyan tagline and URL on the grid floor. Bump the `?v=` query on the meta tags when it changes so link previews refresh.
- Promo video: 15s portrait, title card on the scene, gameplay clips with sunset-gradient captions that glitch in, end card with the URL.

## Rules
- Dark only. Respect prefers-reduced-motion.
- Every page: title, description, canonical, Open Graph, Twitter card, theme-color (#10042a), favicon set.
- Footer on content pages carries the "Part of 30 Products 30 Days" badge linking to https://30products30days.com.
- New assets must use these tokens. If one is missing, extend this file first.

## Shape Recall (Sketchbook)
Shape Recall has its own look, chosen from three directions: an index card on a ruled notebook page.
- Paper #f3ead4 with blue rules and a red margin line, card #fffef8, ink #23211d, marker blue #2748b8, marker red #c92f26, marker green #1f7a4a, highlighter yellow #ffd84d and pink #ff8fb8.
- Type: Caveat 700 for headings and numbers, Patrick Hand for body and buttons. Both are self-hosted in `/fonts`.
- The card rests 1.5 degrees off square. Flip: it lifts, tilts and squashes on its horizontal axis, with a soft shadow that spreads.
- The question card is drawn in wobbly marker, the player answers in pencil, the verdict is a red-pen tick or cross, and results sit on a yellow sticky note.
- Buttons have hand-drawn corners and a 3px hard shadow.
