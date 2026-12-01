# Asset licences and consent register

Every image, icon and font on the site is listed here: source, licence and consent. Update this file whenever an asset is added.

| Asset | File | Source | Licence / status | Consent needed |
|---|---|---|---|---|
| **THIRD SPACE logo (official)** | master `design-assets/brand/third-space-logo-master.webp` (1254x1254, black on white); vector trace `public/brand/third-space-logo.svg` and `-white.svg` (script `scripts/make-logo.mjs`, 0.8% edge-pixel difference from the master); icons `public/icon-*.png`, `src/app/apple-icon.png`, `src/app/icon.svg`, `assets/og-logo.png`, `public/brand/third-space-logo-512.png` (script `scripts/make-icons.mjs`) | Supplied by the owner on 2026-11-30 | Owner's brand. Only change made: vector trace, a white one-colour version, and white or round backgrounds for icons. Colours and proportions are as supplied | No |
| Earlier placeholder doorway mark | removed | Original placeholder, replaced by the official logo | n/a | No |
| Illustrations (4 scenes, 404, empty, error) | `src/components/illustrations.tsx`, `state-art.tsx` | Original vector work | Project-owned | No |
| Mode badges | `src/components/mode-badge.tsx` | Original vector work | Project-owned | No |
| Decorative backgrounds | `public/backgrounds/*.svg` | Original vector work | Project-owned | No |
| Share image | `src/app/opengraph-image.tsx` | Generated in code from original shapes | Project-owned | No |
| **Home hero picture** | `public/images/hero/third-space-hero.webp` (master: `design-assets/hero/third-space-hero-master.webp`) | **AI-generated concept image**, supplied by the owner on 2026-11-30 | Owner-supplied; generator terms apply (owner to confirm commercial use). **It is not a photograph of the venue.** | No real people in the picture |
| **Private theatre picture** | `public/images/theatre/third-space-theatre.webp` (master: `design-assets/theatre/third-space-theatre-master.png`, script `scripts/make-theatre-image.mjs`) | **AI-generated concept image**, supplied by the owner on 2026-11-30, 560x315 PNG, upscaled 2x for use. **The screen showed a third-party film monster (trademarked character); that area was replaced with a neutral sunset before publishing.** | Owner-supplied; generator terms apply (owner to confirm). Not a photograph of the venue. | No real people in the picture |
| **Podcast studio picture** | `public/images/podcast/third-space-podcast.webp` (master `design-assets/podcast/third-space-podcast-master.webp`, script `scripts/make-service-images.mjs`) | **AI-generated concept image**, supplied by the owner on 2026-11-30. A small generator watermark at the bottom right was cropped off (bottom 50 px) | Owner-supplied; generator terms apply (owner to confirm). Not a photograph of the venue | No real people |
| **Content-creation studio picture** | `public/images/studio/third-space-studio.webp` (master `design-assets/studio/third-space-studio-master.webp`) | **AI-generated concept image**, supplied by the owner on 2026-11-30. **It shows one generated person (a creator at the desk).** | Owner-supplied; generator terms apply. Not a photograph of the venue and not a real person; do not describe him as a team member or guest | Not applicable (generated person); never present as a real customer or testimonial |
| **Gallery set (3 pictures with the THIRD SPACE sign)** | `public/images/gallery/third-space-{theatre,podcast,creative}-sign.webp` (masters `design-assets/gallery/`, script `scripts/make-gallery-images.mjs`) | **AI-generated concept images**, supplied by the owner on 2026-12-01. **The theatre master showed a real film title card (film name and an actor's likeness) on the screen; that area was replaced with a neutral sunset before publishing.** | Owner-supplied; generator terms apply (owner to confirm). Not photographs of the venue | No real people |
| Poppins font | via `next/font/google` | Google Fonts | SIL Open Font Licence | No |

## Rule for the hero picture

The hero is a concept visual of the three experiences. When the venue is built and photographed, replace it with a real photo of the room (same slot, `src/config/images.ts`) and change this row. Until then, avoid wording such as "our actual rooms" beside it; the rooms and prices on the booking pages are the source of truth.
