# Shape Rush design system: Neon rhythm

Voice: quick, bright, arcade-clear. Short sentences, verbs first, no hype words.
Idea: a rhythm-game stage at night. Cards fall down lanes onto a glowing hit line.

## Colour
| Token | Hex | Use |
|---|---|---|
| bg | #0b0618 | Page and game stage |
| card | #150c2e | Cards, panels |
| lane | #2a1a55 | Lane lines, hairlines |
| ink | #f4f0ff | Primary text |
| soft | #a79bd1 | Secondary text |
| magenta | #ff3ea5 | Hit line, primary buttons, danger |
| cyan | #2ef2ff | Links, player ink, borders |
| lime | #c6ff3d | Combo, success, star cards |
| gold | #ffd23d | Power-up cards, weekly shape, new best, toasts for rewards |

Cards cycle cyan, magenta and lime by shape. Never put coloured text on a coloured fill; use bg (#0b0618) on magenta or lime.

## Type
- Display: Audiowide 400, for titles, scores and buttons. Self-hosted in /fonts.
- Body: Rajdhani 500 and 700, 19px base, 1.4 to 1.6 line height.
- Sentence case everywhere.

## Shape and spacing
- Cards: 6px radius, 2.5px coloured border, soft glow of the same colour (glow grows near the line).
- Panels: 14px radius, 2px cyan border, 6px magenta offset shadow.
- Buttons: 10px radius, 2px ink border, 4px cyan offset shadow, 44px minimum tap target (58px for primary).
- Spacing steps: 4, 8, 12, 16, 24, 40.

## Components
Hit line (4px magenta with glow), lane lines (2px lane colour), shape card, HUD (lives, level, combo, score), panel, primary button, 44px icon button, toast, footer badge.

## Rules
- Dark only. Respect prefers-reduced-motion.
- Every page: title, description, canonical, Open Graph, Twitter card, theme-color, favicon set.
- Footer on content pages carries the "Part of 30 Products 30 Days" badge linking to https://30products30days.com.
- New assets must use these tokens. If one is missing, extend this file first.

## Shape Recall (Sketchbook)
Shape Recall has its own look, chosen from three directions: an index card on a ruled notebook page.
- Paper #f3ead4 with blue rules and a red margin line, card #fffef8, ink #23211d, marker blue #2748b8, marker red #c92f26, marker green #1f7a4a, highlighter yellow #ffd84d and pink #ff8fb8.
- Type: Caveat 700 for headings and numbers, Patrick Hand for body and buttons. Both are self-hosted in `/fonts`.
- The card rests 1.5 degrees off square. Flip: it lifts, tilts and squashes on its horizontal axis, with a soft shadow that spreads.
- The question card is drawn in wobbly marker, the player answers in pencil, the verdict is a red-pen tick or cross, and results sit on a yellow sticky note.
- Buttons have hand-drawn corners and a 3px hard shadow.
