// Traces the owner-supplied logo (design-assets/brand/third-space-logo-master.webp: orange artwork on black,
// 2000x2000) into a clean vector badge: a black disc with the orange artwork on top.
// public/brand/third-space-logo.svg and ...-white.svg are the same badge (it carries its own black disc, so it
// reads on white and on dark bands alike); the two names are kept so existing references keep working.
// Needs: npm i --no-save potrace. Run: node scripts/make-logo.mjs, then node scripts/make-icons.mjs
import potrace from "potrace";
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const master = "design-assets/brand/third-space-logo-master.webp";
const ORANGE = "#FEA101"; // sampled from the master (median of the artwork pixels)
const BLACK = "#000000";
const SIZE = 1254;
// The outer ring is centred at (992, 1007) with an outer radius of ~966 px in the master; crop a square around it.
const crop = { left: 24, top: 39, width: 1936, height: 1936 };

const red = sharp(master).extract(crop).resize(SIZE, SIZE).removeAlpha().extractChannel("red");
// Artwork becomes dark on white so potrace traces it.
const png = await red.clone().negate().normalise().png().toBuffer();

// The black backdrop is everything the ring encloses (the hand-drawn ring is not a perfect circle, so a
// geometric disc would peek out). Flood-fill the outside from the border, then shrink the inside by a few
// pixels so its edge stays under the orange ring.
const { data } = await red.clone().raw().toBuffer({ resolveWithObject: true });
const outside = new Uint8Array(SIZE * SIZE);
const stack = [];
for (let i = 0; i < SIZE; i++) stack.push(i, (SIZE - 1) * SIZE + i, i * SIZE, i * SIZE + SIZE - 1);
while (stack.length) {
  const p = stack.pop();
  if (outside[p] || data[p] > 128) continue;
  outside[p] = 1;
  const x = p % SIZE, y = (p / SIZE) | 0;
  if (x > 0) stack.push(p - 1);
  if (x < SIZE - 1) stack.push(p + 1);
  if (y > 0) stack.push(p - SIZE);
  if (y < SIZE - 1) stack.push(p + SIZE);
}
const SHRINK = 5;
const disc = Buffer.alloc(SIZE * SIZE, 255);
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) {
    let inside = !outside[y * SIZE + x];
    for (let d = -SHRINK; inside && d <= SHRINK; d += SHRINK)
      for (let e = -SHRINK; inside && e <= SHRINK; e += SHRINK) {
        const xx = x + d, yy = y + e;
        if (xx < 0 || yy < 0 || xx >= SIZE || yy >= SIZE || outside[yy * SIZE + xx]) inside = false;
      }
    if (inside) disc[y * SIZE + x] = 0;
  }
const discPng = await sharp(disc, { raw: { width: SIZE, height: SIZE, channels: 1 } }).png().toBuffer();
const trace = (buf, opts) => new Promise((ok, no) => potrace.trace(buf, opts, (e, svg) => (e ? no(e) : ok(svg))));
const discPath = (await trace(discPng, { threshold: 128, turdSize: 50, optTolerance: 0.4 }))
  .match(/<path[^>]*\/>/)[0].replace(/fill="[^"]*"/, `fill="${BLACK}"`).replace(/\sstroke="[^"]*"/g, "");

potrace.trace(png, { threshold: 128, turdSize: 12, optTolerance: 0.35, alphaMax: 1.1, color: ORANGE, background: "transparent" }, (err, svg) => {
  if (err) throw err;
  const body = svg.replace(/<svg[^>]*>/, "").replace("</svg>", "").replace(/fill="[^"]*"/g, `fill="${ORANGE}"`).replace(/\sstroke="[^"]*"/g, "");
  const out =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}" role="img" aria-label="THIRD SPACE">` +
    `${discPath}${body}</svg>\n`;
  writeFileSync("public/brand/third-space-logo.svg", out);
  writeFileSync("public/brand/third-space-logo-white.svg", out);
  console.log("written", out.length, "bytes");
});
