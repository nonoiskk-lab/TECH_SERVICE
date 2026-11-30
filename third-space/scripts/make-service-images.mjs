// Builds the podcast and studio pictures from the owner-supplied masters (1672x941 WebP): public/images/{podcast,studio}/*.webp, 1600 px wide.
// The podcast master carries a small generator watermark at the bottom right (about x 1609-1652, y 893-924), so the bottom 50 px are cut off.
// Run: node scripts/make-service-images.mjs
import sharp from "sharp";

const jobs = [
  { src: "design-assets/podcast/third-space-podcast-master.webp", out: "public/images/podcast/third-space-podcast.webp", crop: { left: 0, top: 0, width: 1672, height: 891 } },
  { src: "design-assets/studio/third-space-studio-master.webp", out: "public/images/studio/third-space-studio.webp", crop: { left: 0, top: 0, width: 1672, height: 941 } },
];
for (const j of jobs) {
  const info = await sharp(j.src)
    .extract(j.crop)
    .resize({ width: 1600, kernel: "lanczos3" })
    .webp({ quality: 84, effort: 6, smartSubsample: true })
    .toFile(j.out);
  console.log(j.out, info.width + "x" + info.height, info.size, "bytes");
}
