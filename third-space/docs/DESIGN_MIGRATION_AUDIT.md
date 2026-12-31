# Phase 2 design migration audit (podyx family), 4 Dec 2026

Reference: https://www.podyx.com/ was read for its colour strategy, type hierarchy and section order only. No copy and no brand device was reused; the mark stays the microphone-as-"I" logo. On 2026-12-12 the owner supplied a colour version (orange artwork on a black badge), which replaced the black one-colour version everywhere.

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

## Podyx audit applied (4 Dec 2026): visible changes, each with its reason
Method: the owner's PDF "Podyx design system — audit and rebuild" was read in full; `npm run design-audit` measures the same categories on our own build. Rules and thresholds are in `docs/DESIGN_GOVERNANCE.md`; they are enforced by `e2e/design-governance.spec.ts`.

| Change | Why (audit finding) |
|---|---|
| "Book this" (×8 on /pricing), "Book" (×3 on home) → **Book now**; "See the plan" → **See all prices**; "Visit the room (for free)" → **Visit the space free**; hero CTA "See prices and slots · From ₹799" → **See all prices · From ₹799** | D-03: one label per action |
| Footer column titles, booking-step titles, receipt/enquiry/policy/account/modal/map card titles: `h2` → `h3` (same look family, one shared size scale) | D-01: one H2 size per page (home was 52 / 36 / 30 / 24 / 20 px) |
| Faq and Equipment titles lose their local `text-3xl / text-5xl`; they take the one section-title size | D-01 |
| Home: stat strip and FAQ now sit on the light band, reviews (when shown) move to white; Features: steps are white, FAQ is light; Podcast Studio and the two "in Dhanbad" pages alternate white/light (they were 6 white sections in a row) | D-10: no three same backgrounds in a row |
| Stat strips use a tight section token (48 / 64 px, symmetric) instead of `py-6 sm:py-12` and `py-10 sm:py-14` | D-02: symmetric, tokenised section padding |
| Footer links, legal links, phone and email, price-list links: 36 / 23 / 40 px → 44 px | D-05: tap targets |
| Radius: 6 → 8, 4 → 8, 14 / 16 / 24 → 12 or 20, 28 → 20 (pictures share the card radius) | D-08: four shapes |
| Selected / hover glow (24 px blur) → a 3 px ring; `shadow-xl` / `shadow-2xl` → `--elev-2` | D-06: three elevations and one ring |
| z-index 30, 35, 36 → 40 / 50 (bars 40, WhatsApp button and action bar 50) | D-09: z-index scale |
| `.5s` picture zoom → 400 ms token; `.15s` literals → `--ts-dur-fast` | D-11: three durations |
| Table and summary-row paddings in rem fractions → 12/16 and 8 px | D-12: whole pixels |
| Header turns into the full bar at 1024 px (was 1180); Tailwind's unused 2xl (1536) breakpoint switched off, so the built CSS has exactly 640 / 768 / 1024 / 1280 | D-07: breakpoint set |
| SEO pages (private theatre / podcast studio "in Dhanbad") end with the shared CTA band instead of a bare button | one closing call to action everywhere |

Not done, and why: see section 9 of `docs/DESIGN_GOVERNANCE.md` (calendar cell width, 20 / 40 px spacing, colour merges).
