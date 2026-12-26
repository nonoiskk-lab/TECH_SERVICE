// Design-system drift audit, the same measurements the Podyx audit took (distinct values per category), run on THIRD SPACE.
// Usage: BASE_URL=http://localhost:3110 node scripts/design-audit.mjs [--json]
// It drives a real browser with true device emulation (the Podyx audit's UNVERIFIED U-1 was measuring inside a side panel), so 390 and 1280 are real.
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL || "http://localhost:3110";
const PAGES = ["/", "/features", "/pricing", "/about", "/book?package=podcast", "/podcast-studio", "/faqs", "/contact", "/gallery", "/visit"];
const VIEWPORTS = [{ name: "1280", width: 1280, height: 800, mobile: false }, { name: "390", width: 390, height: 844, mobile: true }];

const measure = () => {
  const vis = [...document.body.querySelectorAll("*")].filter((e) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !e.closest("svg") && !e.closest("script,style");
  });
  const set = () => new Map();
  const add = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const m = { fontSize: set(), textColor: set(), surface: set(), radius: set(), shadow: set(), duration: set(), padding: set(), gap: set(), h2: set(), sectionPad: set() };
  for (const e of vis) {
    const cs = getComputedStyle(e);
    const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText) { add(m.fontSize, cs.fontSize); add(m.textColor, cs.color); }
    const bg = cs.backgroundColor; if (bg && bg !== "rgba(0, 0, 0, 0)") add(m.surface, bg);
    if (cs.borderTopLeftRadius !== "0px") add(m.radius, parseFloat(cs.borderTopLeftRadius) >= 999 ? "pill" : cs.borderTopLeftRadius);
    if (cs.boxShadow !== "none") add(m.shadow, cs.boxShadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px,? ?/g, "").trim());
    for (const d of (cs.transitionDuration || "").split(",")) if (d.trim() && d.trim() !== "0s") add(m.duration, d.trim());
    for (const p of ["paddingTop", "paddingBottom", "paddingLeft", "paddingRight"]) if (cs[p] !== "0px") add(m.padding, cs[p]);
    if (cs.display.includes("flex") || cs.display.includes("grid")) for (const g of [cs.rowGap, cs.columnGap]) if (g && g !== "normal" && g !== "0px") add(m.gap, g);
    if (e.tagName === "H2") add(m.h2, cs.fontSize);
  }
  const main = document.getElementById("main");
  const sections = main ? [...main.children].map((s) => {
    const cs = getComputedStyle(s);
    return { cls: (s.id || s.className || s.tagName).toString().slice(0, 40), pt: cs.paddingTop, pb: cs.paddingBottom, bg: cs.backgroundColor };
  }) : [];
  const small = [...document.querySelectorAll("a, button, input, select, summary, [role=tab]")].filter((e) => {
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !e.closest(".sr-only") && !(e.tagName === "INPUT" && e.closest("label")) && !e.className?.toString().includes("sr-only") && !(e.tagName === "A" && cs.display === "inline" && e.closest("p, li, address"));
  }).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((x) => x.h < 44 || x.w < 44);
  const ctas = [...document.querySelectorAll("a.ts-btn, button.ts-btn")].map((e) => e.innerText.trim()).filter(Boolean);
  const obj = (mp) => Object.fromEntries([...mp.entries()].sort((a, b) => b[1] - a[1]));
  return { counts: Object.fromEntries(Object.entries(m).filter(([k]) => k !== "sectionPad").map(([k, v]) => [k, obj(v)])), sections, small, ctas, headings: [...document.querySelectorAll("h1,h2,h3")].map((h) => h.tagName) };
};

const out = { pages: {}, css: {} };
const browser = await chromium.launch();
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  for (const path of PAGES) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    out.pages[`${vp.name} ${path}`] = await page.evaluate(measure);
  }
  await ctx.close();
}
await browser.close();

// Static CSS facts from the built stylesheets.
let css = "";
for (const dir of [".next/static/chunks", ".next/static/css"]) {
  try { for (const f of readdirSync(dir)) if (f.endsWith(".css")) css += readFileSync(`${dir}/${f}`, "utf8"); } catch { /* not built */ }
}
const uniq = (arr) => [...new Set(arr)].sort();
out.css = {
  // Tailwind 4 writes "@media (width>=40rem)"; hand-written rules use "(min-width: 1024px)". Both are read and converted to px.
  breakpoints: uniq([...css.matchAll(/@media[^{]*?\((?:min-width|max-width|width\s*>=|width\s*<=|width\s*>|width\s*<)\s*:?\s*([\d.]+)(px|rem|em)\)/g)].map((m) => Math.round(parseFloat(m[1]) * (m[2] === "px" ? 1 : 16)) + "px")).sort((a, b) => parseInt(a) - parseInt(b)),
  zIndex: uniq([...css.matchAll(/z-index:\s*(-?\d+)/g)].map((m) => m[1])),
  hexInRules: uniq([...css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase())).length,
  transitionDurations: uniq([...css.matchAll(/(?:transition(?:-duration)?):[^;}]*?([\d.]+m?s)/g)].map((m) => m[1])),
};

const merge = (key, vpName) => {
  const total = new Map();
  for (const [k, v] of Object.entries(out.pages)) if (k.startsWith(vpName)) for (const [val, n] of Object.entries(v.counts[key])) total.set(val, (total.get(val) || 0) + n);
  return [...total.entries()].sort((a, b) => b[1] - a[1]);
};
if (process.argv.includes("--json")) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }

for (const vp of VIEWPORTS) {
  console.log(`\n=== ${vp.name}px, ${PAGES.length} pages ===`);
  for (const key of ["fontSize", "textColor", "surface", "padding", "gap", "radius", "shadow", "duration", "h2"]) {
    const r = merge(key, vp.name);
    console.log(`${key.padEnd(10)} ${String(r.length).padStart(3)} distinct${key === "h2" || key === "radius" || key === "duration" ? "  → " + r.map(([v, n]) => `${v}×${n}`).join(", ") : ""}`);
  }
}
console.log("\nH2 sizes per page (1280):");
for (const [k, v] of Object.entries(out.pages)) if (k.startsWith("1280")) console.log(" ", k.slice(5).padEnd(26), Object.keys(v.counts.h2).join(", ") || "-");
console.log("\nTap targets under 44px (390):");
for (const [k, v] of Object.entries(out.pages)) if (k.startsWith("390") && v.small.length) console.log(" ", k.slice(4).padEnd(26), v.small.slice(0, 6).map((s) => `${s.t}(${s.w}×${s.h})`).join(" | "));
console.log("\nSection padding and background, in document order (1280):");
for (const [k, v] of Object.entries(out.pages)) if (k.startsWith("1280") && ["/", "/features", "/pricing", "/about"].includes(k.slice(5))) {
  console.log(" ", k.slice(5)); for (const s of v.sections) console.log("    ", s.cls.padEnd(42), `${s.pt}/${s.pb}`.padEnd(12), s.bg);
}
const labels = new Map();
for (const v of Object.values(out.pages)) for (const c of v.ctas) labels.set(c, (labels.get(c) || 0) + 1);
console.log("\nButton labels (a.ts-btn / button.ts-btn):", labels.size, "distinct");
console.log([...labels.entries()].sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l}×${n}`).join(" · "));
console.log("\nBuilt CSS:", JSON.stringify(out.css));
