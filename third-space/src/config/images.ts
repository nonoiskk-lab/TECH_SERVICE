/**
 * Real photos, set here once the shoot is done (docs/IMAGE_SIZE_SHEET.md, docs/IMAGE_CREATIVE_BRIEF.md).
 * Put the file in `public/img/...` and set the path. While a value is `null` the site shows the original
 * illustration instead, so nothing breaks and no picture claims to be the real venue.
 */
export type Photo = { src: string; width: number; height: number; alt: string };

/** Home hero, right side. 4:5 portrait, 1080x1350, theatre room wide in warm light, screen glow in the upper half. */
export const HERO_PHOTO: Photo | null = null;

/** Two small overlap tiles on the hero (4:3, 640x480): podcast desk and creative studio. */
export const HERO_TILES: { podcast: Photo | null; studio: Photo | null } = { podcast: null, studio: null };
