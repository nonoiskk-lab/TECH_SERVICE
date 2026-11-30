# Asset licences and consent register

Every image, icon and font on the site is listed here: source, licence and consent. Update this file whenever an asset is added.

| Asset | File | Source | Licence / status | Consent needed |
|---|---|---|---|---|
| Logo mark and colourways | `public/brand/logo-mark*.svg`, `src/app/icon.svg`, PNG icons | Original vector work for this project (placeholder until the owner supplies the final logo) | Project-owned | No |
| Illustrations (4 scenes, 404, empty, error) | `src/components/illustrations.tsx`, `state-art.tsx` | Original vector work | Project-owned | No |
| Mode badges | `src/components/mode-badge.tsx` | Original vector work | Project-owned | No |
| Decorative backgrounds | `public/backgrounds/*.svg` | Original vector work | Project-owned | No |
| Share image | `src/app/opengraph-image.tsx` | Generated in code from original shapes | Project-owned | No |
| **Home hero picture** | `public/images/hero/third-space-hero.webp` (master: `design-assets/hero/third-space-hero-master.webp`) | **AI-generated concept image**, supplied by the owner on 2026-11-30 | Owner-supplied; generator terms apply (owner to confirm commercial use). **It is not a photograph of the venue.** | No real people in the picture |
| **Private theatre picture** | `public/images/theatre/third-space-theatre.webp` (master: `design-assets/theatre/third-space-theatre-master.png`, script `scripts/make-theatre-image.mjs`) | **AI-generated concept image**, supplied by the owner on 2026-11-30, 560x315 PNG, upscaled 2x for use. **The screen showed a third-party film monster (trademarked character); that area was replaced with a neutral sunset before publishing.** | Owner-supplied; generator terms apply (owner to confirm). Not a photograph of the venue. | No real people in the picture |
| Poppins font | via `next/font/google` | Google Fonts | SIL Open Font Licence | No |

## Rule for the hero picture

The hero is a concept visual of the three experiences. When the venue is built and photographed, replace it with a real photo of the room (same slot, `src/config/images.ts`) and change this row. Until then, avoid wording such as "our actual rooms" beside it; the rooms and prices on the booking pages are the source of truth.
