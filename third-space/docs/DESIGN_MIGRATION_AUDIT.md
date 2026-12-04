# Phase 2 design migration audit (podyx family), 4 Dec 2026

Reference: https://www.podyx.com/ was read for its colour strategy, type hierarchy and section order only. No copy and no brand device was reused; the mark stays the microphone-as-"I" logo (unchanged by owner decision: no logo work).

Premise corrected (R1): the brief said the site was dark. It was not: v7 was a saturated indigo hero with glossy 3D shapes on a white page. Phase 2 moved the header, hero and page banners to a light canvas.

## Before and after, component by component

| Component / area | Before | After | What broke on the way, and the fix |
|---|---|---|---|
| Header | Indigo bar, white uppercase links | White bar, hairline, sentence-case links, indigo "Book now" | e2e header colour check updated; links now visible from 1180 px (was 1340) |
| Home hero | Indigo band, floating glossy shapes, white headline | Cool-white canvas, dark headline (tight tracking), one indigo CTA, picture in a rounded hairline frame | e2e hero colour and underline checks updated (underline is brand indigo on light) |
| Page banner (30 pages) | Centred title on indigo with shapes | Left-aligned title on cool white, hairline under it | none |
| Experience rows (3) | Night panels | Cool-white panels, brand icon disc | e2e "rows on the night band" test rewritten |
| Gallery | Night band | Cool-white band | none |
| Statement band | Indigo with shapes | Lavender, ink text, no shapes | none |
| Visit split | Indigo panel | Cool-white panel | none |
| FAQ | Open list | Accordion; each question is an `h3` inside its `summary` | the master test looks for `#faq h3`: kept true by the heading-in-summary markup |
| Stat blocks | none | Oversized figure + label; figures read from catalogue and settings; advance block hidden when no online advance | phone page-height guard (15,200 px) exceeded by 85 px: stats compacted to three columns and trimmed padding |
| Footer | Night | Night (kept on purpose: it is the dark theme's one place on the live site) | none |
| Primary button on dark surfaces | White with indigo text; pressed fill was indigo (text vanished while pressed) | Pressed fill is lavender on indigo and night | found by the dark-theme axe run on /admin/design; fixed in `globals.css` |
| Error text and borders on dark | Red 700 (fails 3:1 / 4.5:1 on night) | Light red on night, white on indigo | found by axe; new primitive `--p-red-200` |
| Status badge on dark | Transparent chip, text fails | Own white chip | found by axe |
| Skeleton, toast, modal, device frame, photo frame, action bar, loading button, checkbox, radio | missing or implicit | Library components with every state | `aria-label` on a bare `div` removed (axe) |

## Typography
Display: Bricolage Grotesque (Latin). Body and fallback: Poppins, loaded with its Devanagari subset, so any Devanagari character in a heading falls through to Poppins. Pairing rule: **display face first, Poppins second, never Inter**. All current Hindi copy is Hinglish (Latin script), so no Devanagari string is on screen today; the pairing is guarded by `tests/design-ramp.test.ts`.

## Colour
Indigo ramp 50 to 900 in `tokens.css`, measured on `/admin/design` and in `tests/design-ramp.test.ts` (text steps 700 to 900 on white pass 4.5:1; button fill 500, hover 600 and pressed 800 take white text at 4.5:1 or better; surfaces 50 to 200 take ink text; weak steps 300 and 400 are asserted NOT to be text colours). Delta from podyx blue #2449ef in HSL: hue 239 vs 229, saturation 70% vs 86%, lightness 62% vs 54%; the test requires at least 8, 10 and 6 points of difference. Accent choice: indigo (owner, 4 Dec 2026); amber was the alternative and is dropped.

## Dark theme
Kept working as `.ts-band-night` (and `.ts-dark`, the indigo variant). `/admin/design` renders the whole component library on it next to the light one, and the staff-screen axe test runs over both.

## Not done, said plainly
- Neutral (grey) ramp 50 to 900 and a full-site dark mode switch: not built; the dark theme is the night band.
- "Zero hardcoded hex or px outside the token file": hex is clean in `globals.css` and the new layer; literal px values and Tailwind arbitrary values remain across older components. Not claimed fixed.
- Mega-menu navigation, founder note, support-contact block, proof-strip logos: not built (they need real content; R3).
- Testimonials show only real, consented reviews; the layout is documented with a labelled sample.
- Home and one service page and /book were restyled through shared components; each page's own text was not rewritten.
