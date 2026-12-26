# Design governance (Podyx audit applied to THIRD SPACE, 4 Dec 2026)

Source: the owner's PDF "Podyx design system — audit and rebuild". Its method and rules are adopted; its numbers are checked against our own site (`npm run design-audit`), not copied. Nothing from podyx.com's text, imagery or brand is used.

## 1. The source of truth
The stylesheet is the source of truth: `src/styles/tokens.css` (values) and `src/app/globals.css` (components). This document and `/admin/design` describe them; if they disagree, the stylesheet wins and the document is fixed. A value that is not in `tokens.css` is a bug, with the exceptions listed in section 6.

## 2. Naming
Tokens are named by role, in three layers: **primitive** (`--p-indigo-600`, a raw value), **semantic** (`--ts-brand`, `--ts-line`, what it is for), **component** (`--ts-btn-h`, what one component reads). A component never reads a primitive. Pattern: `--{layer}-{family}-{role}[-{modifier}]`. Older names stay as aliases (see section 5).

## 3. The scales (what the site actually uses)
| Family | Allowed values | Where |
|---|---|---|
| Spacing | 4, 8, 12, 16, 24, 32, 48, 64, 80, 96 px (`--space-*`); also 20 (`--space-lg`, kept: see section 6) | `tokens.css` |
| Section padding | 96 (≥1024) / 64 (<1024) = `.ts-section`; 64 / 48 = `.ts-section-tight`; 0. Always symmetric (top = bottom) | `.ts-section`, `.ts-section-tight` |
| Radius | 8 (badges, small tiles), 12 (fields, menu items), 20 (cards **and pictures**), pill (buttons, chips, tabs); 50% for dots | `--ts-radius-*` |
| Elevation | `--elev-1` cards, `--elev-2` raised cards and pictures, `--elev-3` the hero picture; plus one 3 px focus/selected ring (`--ts-ring-glow`) | `tokens.css` |
| Motion | 150 ms (`--ts-dur-fast`), 250 ms (`--ts-dur`), 400 ms (`--ts-dur-slow`); one easing `--ts-ease` | `tokens.css` |
| Breakpoints | 640, 768, 1024, 1280 (Tailwind's `sm md lg xl`); the header turns into the full bar at 1024 | Tailwind |
| z-index | 0, 10, 20, 40, 50, 60. 40 = header and bottom bars, 50 = WhatsApp button and the action bar, 60 = mega-menu | globals / components |
| Type | One fluid scale: `--fs-display-xl`, `--fs-display`, `--fs-title` (every H2), `--fs-heading` (cards, H3), `--fs-subheading` (H4), body 16/26 | `tokens.css` |
| Tap target | 44 px for anything a finger presses (`--ts-tap`); 24 px is the floor for a native checkbox or radio inside a label | `--ts-tap` |

## 4. Rules that are enforced by a test (`e2e/design-governance.spec.ts`)
1. **One "from" price.** Every "From ₹N" on every page is the same number (D-04).
2. **One label per action.** Retired labels ("Book this", "Book", "Visit the room", "See the plan") are gone; primary links use: *Book now · See all prices · Visit the space free · Contact · Learn more*, plus the channel-specific *Chat on WhatsApp* and *Get directions* (D-03).
3. **One H2 size per page.** A section title is an `h2` at `--fs-title`; a card, step or footer-column title is an `h3` (D-01).
4. **No three sections in a row on the same background** (D-10).
5. **Radius ∈ {8, 12, 20, pill, 50%}**, **at most four distinct shadows** (3 elevations + the ring), **z-index on the scale**, **motion 150/250/400 ms** (D-08, D-06, D-09, D-11).
6. **Footer and price-list links are 44 px tall** on a phone (D-05).

## 5. Deprecating an old name
Never delete a token in the same change that stops using it. Step 1: point the old name at the new value and add a comment `deprecated: use --x` (done for `--ts-radius-xs/lg/xl`, `--ts-glow-primary`). Step 2: when `grep` shows no use, delete it in its own commit. Step 3: note it in `docs/PROGRESS.md`.

## 6. Adding a token
A new token needs a named second use (two places that will read it) and a role name. If only one place needs it, use the nearest existing token. Raw values that are allowed to stay literal: 1 to 3 px strokes, 2 to 3 px focus rings, `rgba` hairline outlines on pictures, decorative glass shapes (`glass-shapes.tsx`, one `rounded-[72px]`), the WhatsApp brand green, and 20 px spacing (`p-5`, `gap-5` etc. appear 73 times in the source; moving them all to 16 or 24 would change most screens and needs a visual review first).

## 7. Pre-publish checklist (10 items)
1. `npm run typecheck`, `npm run lint`, `npm run test:unit`: zero errors.
2. `npm run build`, then `npm run test:e2e` on a cleaned test database: zero failures.
3. `npm run design-audit` against the build: H2 sizes ≤ 1 per page, radius ≤ 5 values, shadows ≤ 4, z-index on the scale.
4. Every new colour/space/radius/shadow/duration is a token (or listed in section 6).
5. New section? Padding is `.ts-section` or `.ts-section-tight`, background alternates.
6. New button? Its label is in the governed list, its height is 44 or 56.
7. New heading? Section title = `h2`, anything inside a card = `h3`.
8. Any price shown comes from the catalogue; no number typed into a page.
9. Phone (390) and desktop (1280) looked at, light and dark where it applies.
10. `docs/PROGRESS.md` updated; new config in `.env.example`.

## 8. Done means
- `npm run design-audit` prints no value outside the sets in section 3, except the known items in section 9.
- `e2e/design-governance.spec.ts` passes on a clean database.
- This document, `docs/DESIGN_SYSTEM.md` and `/admin/design` agree with the stylesheet.

## 9. Known gaps (honest list)
- **Calendar day cells are 38 × 44 px** on a 390 px phone (seven columns inside a padded card cannot be 44 wide). They are above WCAG 2.2's 24 px floor; they meet 44 in height only.
- **Spacing:** values 20 and 40 px are still in use (not on the 4/8/12/16/24/32/48/64/80/96 scale). Counting is in `npm run design-audit` (`padding`, `gap`).
- **Text colours** and **surface colours** are still 11 to 13 distinct values per set; most are tints of the indigo/lavender ramps and status colours. No further merge was made without a visual review.
- **Admin pages** (`/admin`) use the same tokens but are not covered by the governance spec.
