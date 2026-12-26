# THIRD SPACE: colour system (v7.1)

Source of truth: `src/styles/tokens.css`. Every ratio below is computed by `scripts/colour-report.mjs` (WCAG 2.x relative luminance) and enforced by `tests/colour-contrast.test.ts`. The full per-pair table is generated into `docs/COLOUR_CONTRAST_MATRIX.md` (run `node scripts/colour-report.mjs`). If a token change drops any pair under 4.5:1 (text) or 3:1 (UI), the unit test fails.

## 1. Palette (primitives, `--p-*`)

| Family | Token | Hex | Used for |
|---|---|---|---|
| Ink | `--p-ink` | `#15132b` | all body text on light, headings, text on mode fills, lavender-band buttons |
| White | `--p-white` | `#ffffff` | page, cards, text on indigo and night |
| Lavender | `--p-lav-50` | `#f6f5ff` | cool-white band |
| | `--p-lav-100` | `#ecebff` | raised step (summary boxes, selected option) |
| | `--p-lav-200` | `#d3d0ff` | lavender band |
| | `--p-lav-300` | `#d9d6f5` | hairlines (`--ts-line`) |
| Slate | `--p-slate-500` | `#7d79b0` | strong borders (fields, chips) |
| | `--p-slate-700` | `#54508a` | placeholder, booked-slot text, lavender-band borders |
| Indigo (brand) | `--p-indigo-400` | `#7576ea` | decoration only |
| | `--p-indigo-500` | `#5b5ce2` | brand fill, indigo band, primary button |
| | `--p-indigo-600` | `#4a4bd0` | button hover |
| | `--p-indigo-800` | `#3f3bbf` | links, prices, accent text on light, focus ring on light, button pressed |
| | `--p-indigo-900` | `#2f2b9a` | deep shade |
| Night | `--p-night-900` | `#14123a` | night band, footer |
| | `--p-night-800` | `#1d1a52` | cards and rows on night |
| Spark | `--p-spark-400` | `#ffb454` | accent on night only, underline on indigo (decoration) |
| | `--p-spark-300` | `#ffd08a` | decoration |
| Mode | ember 500 / 700 | `#e4572e` / `#b5361a` | theatre fill / text |
| | amber 500 / 800 | `#f2a33a` / `#8a5300` | podcast fill / text, warning text |
| | teal 500 / 700 | `#3fb3a3` / `#0b6e63` | studio fill / text |
| Status | green 700, red 700 | `#1a6340`, `#932a24` | success, error text |

## 2. Roles (semantic, `--ts-*`)

| Role | Token | Resolves to |
|---|---|---|
| Page background | `--ts-bg`, `--ts-bg-card` | white |
| Raised step | `--ts-bg-raised` | lav-100 |
| Hairline | `--ts-line` | lav-300 |
| Strong border | `--ts-border-strong` | slate-500 |
| Text, muted, faint | `--ts-text`, `-muted`, `-faint` | ink (all three: text under headings stays black) |
| Brand fill | `--ts-brand` / hover / pressed | indigo 500 / 600 / 800 |
| Text on brand | `--ts-on-brand` | white |
| Accent text | `--ts-accent` | indigo 800 |
| Focus ring | `--ts-ring` | indigo 800 |
| Status | `--ts-status-ok / warn / bad` | green 700 / amber 800 / red 700 |
| Mode fill / text | `--ts-mode-{theatre,podcast,studio}` / `-text` | 500 / 700-800 shades above |
| Text on mode fill | `--ts-on-mode` | ink |

## 3. Bands (how a section is coloured)

| Band | Class | Background | Text / muted | Accent | Ring | Used on |
|---|---|---|---|---|---|---|
| Page | none | white | ink | indigo 800 | indigo 800 | forms, booking, policies, admin |
| Cool white | `.ts-band-light` | `#f6f5ff` | ink | indigo 800 | indigo 800 | alternate sections |
| Indigo | `.ts-band-dark` | `#5b5ce2` | white / lav-50 `#f6f5ff` | white | white | header, hero, statements |
| Night | `.ts-band-night` | `#14123a` | white / lav-100 `#ecebff`, faint lav-300 `#d9d6f5` | spark `#ffb454` | spark | rows, gallery, footer |
| Lavender | `.ts-band-lavender` | `#d3d0ff` | ink | ink | indigo 800 | soft statements |

Cards inside indigo and night bands reset to white card, ink text, indigo-800 accent (`.ts-card` rule), so a card never inherits white text.

Proportion on a page: about 60 percent white and lavender, 30 percent indigo and night, 10 percent accents (spark, mode colours).

## 4. Verified contrast (computed)

| Pair | Foreground | Background | Ratio | Needs |
|---|---|---|---:|---:|
| Ink text on white | `#15132b` | `#ffffff` | 18.10 | 4.5 |
| Ink on cool white | `#15132b` | `#f6f5ff` | 16.75 | 4.5 |
| Ink on lavender band | `#15132b` | `#d3d0ff` | 12.27 | 4.5 |
| Indigo 800 on white (links, prices) | `#3f3bbf` | `#ffffff` | 8.11 | 4.5 |
| Indigo 800 on cool white | `#3f3bbf` | `#f6f5ff` | 7.50 | 4.5 |
| Indigo 800 on raised | `#3f3bbf` | `#ecebff` | 6.91 | 4.5 |
| White on indigo 500 (hero, primary button) | `#ffffff` | `#5b5ce2` | 5.15 | 4.5 |
| Muted text on indigo band | `#f6f5ff` | `#5b5ce2` | 4.77 | 4.5 |
| White on button hover (indigo 600) | `#ffffff` | `#4a4bd0` | 6.55 | 4.5 |
| White on button pressed (indigo 800) | `#ffffff` | `#3f3bbf` | 8.11 | 4.5 |
| White on night 900 | `#ffffff` | `#14123a` | 17.84 | 4.5 |
| Muted on night 900 | `#ecebff` | `#14123a` | 15.20 | 4.5 |
| Faint on night 900 | `#d9d6f5` | `#14123a` | 12.64 | 4.5 |
| Spark on night 900 | `#ffb454` | `#14123a` | 10.11 | 4.5 |
| Spark on night 800 | `#ffb454` | `#1d1a52` | 9.01 | 4.5 |
| Status ok on white | `#1a6340` | `#ffffff` | 7.23 | 4.5 |
| Status warning on white | `#8a5300` | `#ffffff` | 6.33 | 4.5 |
| Status error on white | `#932a24` | `#ffffff` | 8.09 | 4.5 |
| Theatre label on white | `#b5361a` | `#ffffff` | 5.99 | 4.5 |
| Podcast label on white | `#8a5300` | `#ffffff` | 6.33 | 4.5 |
| Studio label on white | `#0b6e63` | `#ffffff` | 6.13 | 4.5 |
| Placeholder, booked slot | `#54508a` | `#ffffff` | 7.26 | 4.5 |
| Ink on theatre fill | `#15132b` | `#e4572e` | 4.92 | 4.5 |
| Ink on podcast fill | `#15132b` | `#f2a33a` | 8.69 | 4.5 |
| Ink on studio fill | `#15132b` | `#3fb3a3` | 7.06 | 4.5 |
| Strong border on white (UI) | `#7d79b0` | `#ffffff` | 4.01 | 3 |
| Strong border on cool white (UI) | `#7d79b0` | `#f6f5ff` | 3.71 | 3 |
| Strong border on indigo (UI) | `#cecef6` | `#5b5ce2` | 3.38 | 3 |
| Strong border on lavender (UI) | `#54508a` | `#d3d0ff` | 4.92 | 3 |
| Focus ring on night (UI) | `#ffb454` | `#14123a` | 10.11 | 3 |

Result of the full run: 115 of 115 checks pass (see the generated matrix for every row).

## 5. Rules

1. Text under any heading is ink (black) on light surfaces. Muted and faint are not lighter greys; hierarchy comes from size and weight.
2. Spark (`#ffb454`) is text only on night. On indigo or white it is decoration only (the heading underline), because spark on indigo is 2.92:1 and on white 1.76:1.
3. Indigo 400 (`#7576ea`) is never a text background: white on it is about 3.8:1. Hover uses indigo 600.
4. Mode colours are identity, not UI: a 10px dot plus a label, and the 500 fill only on the small mode badge (ink text). They are never a tab, button or border colour. A selected room tab is indigo 500 with white text; the dot gets a white ring so it stays visible. The 700/800 shade is the text colour on white.
5. Disabled controls, "Opening soon" and past slots are flat lav-100 with slate-700 text and a slate-500 border (never opacity, which lowers text contrast). The same goes for headline text: no opacity on text, use a palette colour.
6. Photos are shown as shot. No purple regrade, no overlay tint that changes the product colours. Keep red out of hero crops; on-image text always sits on a solid or scrimmed block.
7. Money and status are never conveyed by colour alone; a label or icon always accompanies it.

## 6. Design-QA conformance fixes (audit of 3 Dec 2026)

Every colour in shared styles comes from a token: `globals.css` and `glass-shapes.tsx` contain no hex literals (enforced by `tests/colour-contrast.test.ts`). Shadows use one colour, night-900 (`--shadow-rgb: 20 18 58`), with only the alpha changing. Glow and tints use `color-mix` on palette tokens. Table rules, icon tiles and the lavender-band hover use `--p-lav-300`, `--p-lav-100` and `--p-indigo-600`. Hero and CTA blobs are built from lav-200, indigo 400/500/600/800 (the capsule under headlines starts at indigo 500, so white text stays at 4.5:1 or more).

## 7. Fixes made while verifying

| Pair | Problem found | Fix |
|---|---|---|
| Indigo band raised step | white text on the old translucent-white step was 3.95:1 | step is now `rgba(21,19,43,0.18)` (darker), so white text stays above 4.5:1 |
| Lavender band border | strong border `#7d79b0` on `#d3d0ff` was 2.72:1 | lavender band uses `--p-slate-700` (4.92:1) |
