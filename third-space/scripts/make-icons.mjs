// Regenerates the PNG icons from the traced owner logo (public/brand/third-space-logo.svg). Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";

const logo = (px) => sharp("public/brand/third-space-logo.svg", { density: 300 }).resize(px, px).png().toBuffer();
const onWhite = async (size, markPx, file) =>
  sharp({ create: { width: size, height: size, channels: 3, background: "#ffffff" } })
    .composite([{ input: await logo(markPx), gravity: "centre" }]).png().toFile(file);

await onWhite(192, 176, "public/icon-192.png");
await onWhite(512, 470, "public/icon-512.png");
await onWhite(512, 360, "public/icon-512-maskable.png"); // inside the 80% safe zone
await onWhite(180, 156, "src/app/apple-icon.png"); // iOS home screen: no transparency
await onWhite(512, 512, "public/brand/third-space-logo-512.png"); // for structured data / email
// Favicon: the logo on a white disc, so it stays visible on dark browser tabs.
writeFileSync("src/app/icon.svg", readFileSync("public/brand/third-space-logo.svg", "utf8").replace(/(<svg[^>]*>)/, '$1<circle cx="627" cy="627" r="627" fill="#ffffff"/>'));
// Plate for the share image: the logo on a white disc.
await sharp({ create: { width: 600, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([
    { input: Buffer.from('<svg width="600" height="600"><circle cx="300" cy="300" r="300" fill="#ffffff"/></svg>') },
    { input: await logo(560), gravity: "centre" },
  ])
  .png({ compressionLevel: 9 })
  .toFile("assets/og-logo.png");
console.log("icons written");
