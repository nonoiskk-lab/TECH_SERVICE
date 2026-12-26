// Builds the small JPEGs used by the per-page share images (assets/og/*.jpg, 560x630) from the site pictures. Run: node scripts/make-og-assets.mjs
import sharp from "sharp";
const jobs = [
  ["public/images/podcast/third-space-podcast.webp", "podcast.jpg", "50% 50%"],
  ["public/images/studio/third-space-studio.webp", "studio.jpg", "72% 50%"],
  ["public/images/gallery/third-space-theatre-sign.webp", "theatre.jpg", "40% 50%"],
  ["public/images/hero/third-space-hero.webp", "hero.jpg", "45% 50%"],
];
for (const [src, out, pos] of jobs) {
  const meta = await sharp(src).metadata();
  const w = Math.round(((meta.height ?? 900) * 560) / 630);
  const px = Math.max(0, Math.min((meta.width ?? 1600) - w, Math.round(((meta.width ?? 1600) - w) * (parseFloat(pos) / 100))));
  await sharp(src).extract({ left: px, top: 0, width: w, height: meta.height ?? 900 }).resize(560, 630).jpeg({ quality: 78, mozjpeg: true }).toFile("assets/og/" + out);
  console.log(out);
}
