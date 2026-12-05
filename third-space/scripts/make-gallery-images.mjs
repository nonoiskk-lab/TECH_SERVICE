// Builds the gallery pictures (each shows the THIRD SPACE sign on the wall) from the owner-supplied masters in design-assets/gallery.
// The theatre master showed a real film title card (a film name and an actor's likeness) on the screen. That is third-party material,
// so the screen is replaced with a neutral warm sunset scene before publishing. The room itself is untouched.
// Run: node scripts/make-gallery-images.mjs
import sharp from "sharp";

const out = "public/images/gallery/";
const webp = { quality: 80, effort: 6, smartSubsample: true };

// Screen picture area of the theatre master (1672x941).
const poly = "822,172 1564,92 1564,536 822,540";
const screen = `<svg xmlns="http://www.w3.org/2000/svg" width="1672" height="941">
  <defs>
    <clipPath id="c"><polygon points="${poly}"/></clipPath>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b2a5c"/><stop offset=".35" stop-color="#8a4f8f"/><stop offset=".62" stop-color="#ff8a3d"/><stop offset="1" stop-color="#ffd08a"/>
    </linearGradient>
    <radialGradient id="sun" cx=".5" cy=".62" r=".35"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient>
    <filter id="b" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <g clip-path="url(#c)"><g filter="url(#b)">
    <rect x="800" y="80" width="780" height="500" fill="url(#sky)"/>
    <rect x="800" y="80" width="780" height="500" fill="url(#sun)"/>
    <path d="M800 400 L960 340 L1080 395 L1220 325 L1340 400 L1450 350 L1580 405 L1580 560 L800 560Z" fill="#6b3a6e" opacity=".85"/>
    <path d="M800 450 L940 410 L1060 450 L1220 395 L1360 455 L1480 415 L1580 455 L1580 560 L800 560Z" fill="#3f2350"/>
  </g></g>
  <polygon points="${poly}" fill="none" stroke="#120a06" stroke-opacity=".55" stroke-width="4"/>
</svg>`;

const jobs = [
  { src: "design-assets/gallery/third-space-theatre-sign-master.webp", file: "third-space-theatre-sign.webp", width: 1600, overlay: screen },
  { src: "design-assets/gallery/third-space-podcast-sign-master.webp", file: "third-space-podcast-sign.webp" }, // 1254x1254, kept at native size
  { src: "design-assets/gallery/third-space-creative-sign-master.webp", file: "third-space-creative-sign.webp" },
];
for (const j of jobs) {
  let img = sharp(j.src);
  if (j.overlay) img = img.composite([{ input: Buffer.from(j.overlay) }]);
  if (j.width) img = sharp(await img.png().toBuffer()).resize({ width: j.width, kernel: "lanczos3" });
  const info = await img.webp(webp).toFile(out + j.file);
  console.log(j.file, info.width + "x" + info.height, info.size, "bytes");
}
