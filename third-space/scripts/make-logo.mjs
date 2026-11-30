// Traces the owner-supplied logo (design-assets/brand/third-space-logo-master.webp, black on white, 1254x1254)
// into clean vector files: public/brand/third-space-logo.svg (black, as supplied) and ...-white.svg (for dark bands).
// Needs: npm i --no-save potrace. Run: node scripts/make-logo.mjs
import potrace from "potrace";
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const master = "design-assets/brand/third-space-logo-master.webp";
const png = await sharp(master).flatten({ background: "#ffffff" }).greyscale().normalise().png().toBuffer();

potrace.trace(png, { threshold: 140, turdSize: 12, optTolerance: 0.35, alphaMax: 1.1, color: "#000000", background: "transparent" }, (err, svg) => {
  if (err) throw err;
  const body = svg.replace(/<svg[^>]*>/, "").replace("</svg>", "").replace(/fill="[^"]*"/g, 'fill="@FILL@"').replace(/\sstroke="[^"]*"/g, "");
  const make = (fill) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1254 1254" width="1254" height="1254" role="img" aria-label="THIRD SPACE">${body.replaceAll("@FILL@", fill)}</svg>\n`;
  writeFileSync("public/brand/third-space-logo.svg", make("#000000"));
  writeFileSync("public/brand/third-space-logo-white.svg", make("#ffffff"));
  console.log("written", make("#000000").length, "bytes");
});
