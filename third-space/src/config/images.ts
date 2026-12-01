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
 * Private theatre room, 16:9, 1600x900 WebP, with the lit THIRD SPACE sign on the wall. AI-generated concept image supplied by the owner
 * (not a photograph of the venue). The supplied picture showed a real film title card (film name and an actor's likeness) on the screen;
 * that area is replaced with a neutral sunset in scripts/make-gallery-images.mjs. See docs/ASSET_LICENCES.md.
 * Used on: home Service Card and "Watch" row, /private-theatre and /private-theatre-in-dhanbad (only when the Legal Gate is open), and the gallery.
 */
export const THEATRE_PHOTO = {
  src: "/images/gallery/third-space-theatre-sign.webp",
  width: 1600,
  height: 900,
  alt: "Private theatre at THIRD SPACE: a lit THIRD SPACE sign on the wall, leather recliners, a large screen and a table with popcorn and drinks.",
} as Photo | null;

/**
 * Podcast Studio room, 1600x853 WebP (two armchairs, two boom-arm microphones, mixer). AI-generated concept image, supplied by the
 * owner on 2026-11-30; the generator watermark was cropped off. Used for the Podcast service only. See docs/ASSET_LICENCES.md.
 */
export const PODCAST_PHOTO = {
  src: "/images/podcast/third-space-podcast.webp",
  width: 1600,
  height: 853,
  alt: "Podcast studio at THIRD SPACE with two armchairs, boom-arm microphones, headphones and a mixing desk on a round table.",
} as Photo | null;

/**
 * Content Creation (creative) studio, 1600x900 WebP (creator at the desk with laptop and microphone, camera on a tripod, ring light, softbox).
 * AI-generated concept image supplied by the owner on 2026-11-30. Used for the Content Creation / Creative Studio service only.
 */
export const STUDIO_PHOTO = {
  src: "/images/studio/third-space-studio.webp",
  width: 1600,
  height: 900,
  alt: "Content creation studio at THIRD SPACE: a creator recording at a desk with a microphone and laptop, with a camera, ring light and studio lighting.",
} as Photo | null;

/** Photo and crop focus per service, for covers and rows. `focus` is the CSS object-position used when the frame is narrower than 16:9. */
export const SERVICE_PHOTOS: Record<"theatre" | "podcast" | "studio", { photo: Photo | null; focus: string }> = {
  theatre: { photo: THEATRE_PHOTO, focus: "42% 50%" }, // keeps the sign on the left and most of the screen
  podcast: { photo: PODCAST_PHOTO, focus: "50% 50%" }, // symmetrical: both microphones stay in the centre
  studio: { photo: STUDIO_PHOTO, focus: "72% 50%" }, // keeps the creator, laptop and ring light; trims the camera at the far left first
};

/**
 * Gallery set: three pictures, each with the THIRD SPACE sign on the wall. AI-generated concept images supplied by the owner on 2026-12-01
 * (not photographs of the venue). The theatre picture originally showed a film title card and an actor's likeness on the screen; that area
 * was replaced with a neutral sunset (scripts/make-gallery-images.mjs). See docs/ASSET_LICENCES.md.
 * `focus` is the CSS object-position used when a frame crops the picture (compact home row, 4:3).
 */
export type GalleryShot = { id: "theatre" | "podcast" | "studio"; photo: Photo; focus: string };
export const GALLERY_SHOTS: GalleryShot[] = [
  {
    id: "theatre",
    focus: "40% 50%",
    photo: {
      src: "/images/gallery/third-space-theatre-sign.webp",
      width: 1600,
      height: 900,
      alt: "Private theatre at THIRD SPACE: a lit THIRD SPACE sign on the wall, leather recliners, a large screen and a table with popcorn and drinks.",
    },
  },
  {
    id: "podcast",
    focus: "50% 50%",
    photo: {
      src: "/images/gallery/third-space-podcast-sign.webp",
      width: 1254,
      height: 1254,
      alt: "Podcast studio at THIRD SPACE: a round table with two boom-arm microphones, headphones and a mixer, two orange chairs and the THIRD SPACE sign on the wall.",
    },
  },
  {
    id: "studio",
    focus: "50% 50%",
    photo: {
      src: "/images/gallery/third-space-creative-sign.webp",
      width: 1254,
      height: 1254,
      alt: "Creative studio at THIRD SPACE: a camera on a tripod, a softbox, a ring light and a chair in front of the lit THIRD SPACE sign.",
    },
  },
];
