// Builds the podcast and studio pictures from the owner-supplied masters (1672x941 WebP): public/images/{podcast,studio}/*.webp, 1600 px wide.
// The podcast master carries a small generator watermark at the bottom right (about x 1609-1652, y 893-924), so the bottom 50 px are cut off.
// Run: node scripts/make-service-images.mjs
import sharp from "sharp";

/**
 * OPTIONAL colour grade (run with RECOLOR=indigo; OFF by default, the owner preferred the original warm pictures). Turns reds into indigo.
 * Original note: (v7, indigo and white): the supplied pictures have a deep RED wall, red cushions and a red light arc, which is not in the
 * palette. Saturated reds are turned into indigo-violet; oranges, ambers, wood, skin and everything else stay as they are.
 * (Hue 0 +/- 7 degrees is fully remapped, fading out by +/- 16; low-saturation pixels are untouched, so skin and wood tones are safe.)
 */
function redsToIndigo(data, channels) {
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < data.length; i += channels) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (d < 0.02) continue;
    const sat = d / (1 - Math.abs(2 * l - 1));
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
    const dist = Math.min(h, 360 - h); // distance from pure red
    const w = (1 - smooth(7, 16, dist)) * smooth(0.55, 0.75, sat);
    if (w <= 0) continue;
    const signed = h > 180 ? h - 360 : h; // -24..+24
    const nh = (262 + signed * 1.4 + 360) % 360; // violet-indigo, a little variation kept
    const ns = Math.min(1, sat * 0.8);
    const c = (1 - Math.abs(2 * l - 1)) * ns, x = c * (1 - Math.abs(((nh / 60) % 2) - 1)), m = l - c / 2;
    const [rr, gg, bb] = nh < 60 ? [c, x, 0] : nh < 120 ? [x, c, 0] : nh < 180 ? [0, c, x] : nh < 240 ? [0, x, c] : nh < 300 ? [x, 0, c] : [c, 0, x];
    data[i] = Math.round((r + ((rr + m) - r) * w) * 255);
    data[i + 1] = Math.round((g + ((gg + m) - g) * w) * 255);
    data[i + 2] = Math.round((b + ((bb + m) - b) * w) * 255);
  }
}

const jobs = [
  { src: "design-assets/podcast/third-space-podcast-master.webp", out: "public/images/podcast/third-space-podcast.webp", crop: { left: 0, top: 0, width: 1672, height: 891 } },
  { src: "design-assets/studio/third-space-studio-master.webp", out: "public/images/studio/third-space-studio.webp", crop: { left: 0, top: 0, width: 1672, height: 941 } },
];
for (const j of jobs) {
  const { data, info: raw } = await sharp(j.src).extract(j.crop).resize({ width: 1600, kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (process.env.RECOLOR === "indigo") redsToIndigo(data, raw.channels); // opt-in only: the owner preferred the original colours (2026-12-03)
  const info = await sharp(data, { raw: { width: raw.width, height: raw.height, channels: raw.channels } }).webp({ quality: 84, effort: 6, smartSubsample: true }).toFile(j.out);
  console.log(j.out, info.width + "x" + info.height, info.size, "bytes");
}
