// Turns raw phone photos into site-ready images. No AI, no upscaling: it only resizes down, fixes rotation and strips EXIF (so GPS location is never published).
// 1. Put the raw photos in incoming/<slot>/ (slots: theatre, podcast, studio, celebration, exterior, reception). JPG, PNG, HEIC and WebP all work.
// 2. Run: npm run photos
// 3. Output goes to public/images/<slot>/<name>-<width>.webp (800, 1600, 2400, only widths the original can fill) and a report shows what is too small.
import sharp from "sharp";
import { mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, parse } from "node:path";

const SLOTS = ["theatre", "podcast", "studio", "celebration", "exterior", "reception"];
const WIDTHS = [800, 1600, 2400];
const MIN_HERO = 2400; // a lead image shown 1168 css px wide needs 2x = 2336 px
const root = new URL("..", import.meta.url).pathname;
let problems = 0;

for (const slot of SLOTS) {
  const dir = join(root, "incoming", slot);
  if (!existsSync(dir)) continue;
  const files = (await readdir(dir)).filter((f) => /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f));
  if (!files.length) continue;
  const outDir = join(root, "public/images", slot);
  await mkdir(outDir, { recursive: true });
  for (const f of files) {
    const name = parse(f).name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const base = sharp(join(dir, f)).rotate(); // honour phone orientation; metadata (incl. GPS) is dropped on output
    const meta = await sharp(await base.clone().toBuffer()).metadata();
    const made = [];
    for (const w of WIDTHS) {
      if (meta.width < w && !(w === WIDTHS[0])) continue; // never upscale
      const target = Math.min(w, meta.width);
      const info = await base.clone().resize({ width: target, withoutEnlargement: true, kernel: "lanczos3" }).webp({ quality: 82, effort: 6 }).toFile(join(outDir, `${name}-${w}.webp`));
      made.push(`${w}:${info.width}x${info.height} ${(info.size / 1024).toFixed(0)}KB`);
    }
    const flag = meta.width < MIN_HERO ? `  <-- ${meta.width}px wide: fine for cards, too small for a hero or lead gallery image (need ${MIN_HERO}px+)` : "";
    if (meta.width < 1600) problems++;
    console.log(`${slot}/${f} (${meta.width}x${meta.height}) -> ${made.join(", ")}${flag}`);
  }
}
if (!existsSync(join(root, "incoming"))) console.log("No incoming/ folder yet. Create incoming/theatre etc. and put the photos there (see docs/PHOTO_SHOOT_GUIDE.md).");
process.exit(problems ? 1 : 0);
