// Regenerates the PNG icons from the traced owner logo (public/brand/third-space-logo.svg). Run: node scripts/make-icons.mjs
// The logo is a black badge with orange artwork, so square icons sit on black and the badge needs no extra plate.
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";

const logo = (px) => sharp("public/brand/third-space-logo.svg", { density: 300 }).resize(px, px).png().toBuffer();
const onBg = async (size, markPx, file, background) =>
  sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: await logo(markPx), gravity: "centre" }]).png({ compressionLevel: 9 }).toFile(file);
const black = { r: 0, g: 0, b: 0, alpha: 1 };
const clear = { r: 0, g: 0, b: 0, alpha: 0 };

await onBg(192, 184, "public/icon-192.png", black);
await onBg(512, 492, "public/icon-512.png", black);
await onBg(512, 400, "public/icon-512-maskable.png", black); // inside the 80% safe zone
await onBg(180, 172, "src/app/apple-icon.png", black); // iOS home screen: no transparency
await onBg(512, 512, "public/brand/third-space-logo-512.png", clear); // for structured data / email
// Favicon: the badge itself (its black disc keeps it visible on light and dark browser tabs).
writeFileSync("src/app/icon.svg", readFileSync("public/brand/third-space-logo.svg", "utf8"));
// Plate for the share image: the badge on its own.
await onBg(600, 600, "assets/og-logo.png", clear);
console.log("icons written");
