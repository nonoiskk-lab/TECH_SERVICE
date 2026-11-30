// Builds public/images/theatre/third-space-theatre.webp from the owner-supplied master.
// The master's screen showed a third-party film monster (a trademarked character), so the screen content is replaced with a neutral
// warm sunset scene before publishing. The room itself is untouched. Run: node scripts/make-theatre-image.mjs
import sharp from "sharp";

const W = 1120, H = 630;
const poly = "524,135 1050,94 1050,364 524,348"; // screen picture area in the 2x working size
const screen = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H - 10}">
  <defs>
    <clipPath id="c"><polygon points="${poly}"/></clipPath>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b2a5c"/><stop offset=".35" stop-color="#8a4f8f"/><stop offset=".62" stop-color="#ff8a3d"/><stop offset="1" stop-color="#ffd08a"/>
    </linearGradient>
    <radialGradient id="sun" cx=".5" cy=".62" r=".35"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient>
    <filter id="b" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>
  <g clip-path="url(#c)"><g filter="url(#b)">
    <rect x="500" y="80" width="570" height="300" fill="url(#sky)"/>
    <rect x="500" y="80" width="570" height="300" fill="url(#sun)"/>
    <path d="M500 300 L620 250 L700 285 L790 235 L880 290 L960 255 L1070 300 L1070 380 L500 380Z" fill="#6b3a6e" opacity=".85"/>
    <path d="M500 330 L600 300 L690 330 L800 290 L900 335 L1000 305 L1070 335 L1070 380 L500 380Z" fill="#3f2350"/>
  </g></g>
  <polygon points="${poly}" fill="none" stroke="#120a06" stroke-opacity=".55" stroke-width="3"/>
</svg>`;

await sharp(process.argv[2] ?? "design-assets/theatre/third-space-theatre-master.png")
  .resize(W, H, { kernel: "lanczos3" })
  .extract({ left: 0, top: 0, width: W, height: H - 10 }) // the master has a light edge row at the bottom
  .flatten({ background: "#1c1410" })
  .composite([{ input: Buffer.from(screen) }])
  .sharpen({ sigma: 0.6 })
  .webp({ quality: 86, effort: 6, smartSubsample: true })
  .toFile("public/images/theatre/third-space-theatre.webp")
  .then((i) => console.log(i));
