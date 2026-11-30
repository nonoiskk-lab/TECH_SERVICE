/**
 * Real photos, set here once the shoot is done (docs/IMAGE_SIZE_SHEET.md, docs/IMAGE_CREATIVE_BRIEF.md).
 * Put the file in `public/img/...` and set the path. While a value is `null` the site shows the original
 * illustration instead, so nothing breaks and no picture claims to be the real venue.
 */
export type Photo = { src: string; width: number; height: number; alt: string };

/**
 * Home hero, right side. One unified interior (private theatre, podcast studio, creative studio), 16:9, 1600x900 WebP.
 * NOTE: this picture is AI-generated (a concept visual), not a photograph of the venue. See docs/ASSET_LICENCES.md.
 * Replace it with a real photo of the room after the shoot (same slot, same file name or a new path here).
 */
export const HERO_PHOTO = {
  src: "/images/hero/third-space-hero.webp",
  width: 1600,
  height: 900,
  alt: "THIRD SPACE experience featuring a private theatre, podcast recording studio and creative content production setup.",
} as Photo | null;

/** Two small overlap tiles on the hero (4:3, 640x480): podcast desk and creative studio. */
export const HERO_TILES: { podcast: Photo | null; studio: Photo | null } = { podcast: null, studio: null };

/**
 * Private theatre room, 16:9, 1120x620 WebP. AI-generated concept image (not a photograph of the venue); the screen content was
 * replaced with a neutral sunset because the supplied picture showed a trademarked film character. See docs/ASSET_LICENCES.md.
 * Used on: home Service Card and "Watch" row, /private-theatre and /private-theatre-in-dhanbad (only when the Legal Gate is open).
 */
export const THEATRE_PHOTO = {
  src: "/images/theatre/third-space-theatre.webp",
  width: 1120,
  height: 620,
  alt: "Private theatre room at THIRD SPACE with a large screen, plush orange seating and a snack table.",
} as Photo | null;
