// Colour contrast report for THIRD SPACE, computed from src/styles/tokens.css (the single source of truth).
// Usage: node scripts/colour-report.mjs        -> prints the report and writes docs/COLOUR_CONTRAST_MATRIX.md; exit 1 if any check fails.
// tests/colour-contrast.test.ts runs the same checks, so a token change that breaks contrast fails the build.
import { readFileSync, writeFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// ---- parse blocks: selector -> { --var: value }
const blocks = [];
for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
  const vars = {};
  for (const d of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim();
  if (Object.keys(vars).length) blocks.push({ sel: m[1].split(",").map((s) => s.trim()), vars });
}
const block = (sel) => blocks.filter((b) => b.sel.includes(sel));
// cascade a surface: later blocks override earlier ones
function surface(...sels) {
  const out = {};
  for (const s of sels) for (const b of block(s)) Object.assign(out, b.vars);
  return out;
}
const resolve = (vars, name, depth = 0) => {
  let v = vars[name];
  if (v === undefined) return undefined;
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  return ref && depth < 12 ? resolve(vars, ref[1], depth + 1) : v;
};

// ---- colour maths (WCAG 2.x)
const hex = (h) => {
  const x = h.replace("#", "");
  const f = x.length === 3 ? x.replace(/./g, (c) => c + c) : x;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
};
const parse = (v) => {
  v = v.trim();
  if (v.startsWith("#")) return { rgb: hex(v), a: 1 };
  const m = v.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(",").map((s) => parseFloat(s));
    return { rgb: p.slice(0, 3), a: p[3] ?? 1 };
  }
  throw new Error("cannot parse colour: " + v);
};
const over = (fg, bg) => fg.rgb.map((c, i) => Math.round(c * fg.a + bg.rgb[i] * (1 - fg.a)));
const lum = (rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
const toHex = (rgb) => "#" + rgb.map((c) => c.toString(16).padStart(2, "0")).join("");

// ---- surfaces (what the browser really computes in each place)
const root = [":root"];
const S = {
  "Page (white)": surface(...root),
  "Cool-white band": surface(...root, ".ts-band-light"),
  "Indigo band (hero, header, statement)": surface(...root, ".ts-band-dark"),
  "White card inside indigo band": surface(...root, ".ts-band-dark", ".ts-band-dark .ts-card"),
  "Night band (rows, gallery, footer)": surface(...root, ".ts-band-night"),
  "White card inside night band": surface(...root, ".ts-band-night", ".ts-band-night .ts-card"),
  "Lavender band": surface(...root, ".ts-band-lavender"),
};

const rows = [];
const failures = [];
function check(group, label, fg, bg, min) {
  const f = fg.rgb, b = bg.rgb;
  const r = ratio(f, b);
  const ok = r >= min;
  rows.push({ group, label, fg: toHex(f), bg: toHex(b), ratio: r, min, ok });
  if (!ok) failures.push(`${group}: ${label} ${toHex(f)} on ${toHex(b)} = ${r.toFixed(2)}:1 (needs ${min}:1)`);
}
const get = (vars, name, under) => {
  const v = resolve(vars, name);
  if (v === undefined) throw new Error(`missing token ${name}`);
  const c = parse(v);
  return c.a < 1 ? { rgb: over(c, { rgb: under }), a: 1 } : c;
};

for (const [name, vars] of Object.entries(S)) {
  const bg = get(vars, "--ts-bg", [255, 255, 255]);
  const card = get(vars, "--ts-bg-card", bg.rgb);
  const raisedC = get(vars, "--ts-bg-raised", bg.rgb);
  const isCardSurface = name.startsWith("White card");
  const base = isCardSurface ? card : bg;
  // text on its own surface and on the raised step
  for (const [tok, label] of [["--ts-text", "text"], ["--ts-text-muted", "muted text"], ["--ts-text-faint", "faint text"], ["--ts-accent", "accent text (links, prices)"]]) {
    check(name, `${label} on surface`, get(vars, tok, base.rgb), base, 4.5);
    check(name, `${label} on raised step`, get(vars, tok, base.rgb), raisedC.rgb ? { rgb: raisedC.rgb, a: 1 } : base, 4.5);
  }
  // focus ring and strong border are UI components: 3:1
  check(name, "focus ring vs surface", get(vars, "--ts-ring", base.rgb), base, 3);
  check(name, "strong border (fields, chips) vs surface", get(vars, "--ts-border-strong", base.rgb), base, 3);
}

// ---- brand fills and buttons (root tokens)
const R = S["Page (white)"];
const white = parse("#ffffff");
const brand = get(R, "--ts-brand", [255, 255, 255]);
const onBrand = get(R, "--ts-on-brand", [255, 255, 255]);
check("Buttons", "primary: on-brand text on brand fill", onBrand, brand, 4.5);
check("Buttons", "primary hover: on-brand text on hover fill", onBrand, get(R, "--ts-brand-hover", [0, 0, 0]), 4.5);
check("Buttons", "primary pressed: on-brand text on pressed fill", onBrand, get(R, "--ts-brand-pressed", [0, 0, 0]), 4.5);
check("Buttons", "ghost on white: accent text and border on white", get(R, "--ts-accent", [255, 255, 255]), white, 4.5);
check("Buttons", "in indigo band: indigo text on white button", parse(resolve(S["Indigo band (hero, header, statement)"], "--p-indigo-800")), white, 4.5);
check("Buttons", "in indigo band: white outline button on indigo", white, get(S["Indigo band (hero, header, statement)"], "--ts-bg", [255, 255, 255]), 4.5);
check("Buttons", "in lavender band: white text on ink button", white, parse(resolve(R, "--p-ink")), 4.5);
check("Buttons", "selected chip, tab, calendar day: on-brand on brand", onBrand, brand, 4.5);

// ---- status, mode, soft text
for (const [sname, bgTok] of [["white", "--p-white"], ["cool white", "--p-lav-50"], ["raised", "--p-lav-100"]]) {
  const b = parse(resolve(R, bgTok));
  for (const [tok, label] of [["--ts-status-ok", "status ok"], ["--ts-status-warn", "status warning"], ["--ts-status-bad", "status error"], ["--ts-mode-theatre-text", "theatre label"], ["--ts-mode-podcast-text", "podcast label"], ["--ts-mode-studio-text", "studio label"], ["--p-slate-700", "placeholder, booked slot"]]) {
    const v = tok.startsWith("--p-") ? resolve(R, tok) : resolve(R, tok);
    check("Status and mode text", `${label} on ${sname}`, parse(v), b, 4.5);
  }
}
for (const m of ["theatre", "podcast", "studio"]) {
  check("Mode fills", `${m}: ink on mode fill (badge, selected tab)`, get(R, "--ts-on-mode", [0, 0, 0]), get(R, `--ts-mode-${m}`, [255, 255, 255]), 4.5);
}

// ---- named pairings called out in the docs
const P = (n) => parse(resolve(R, n));
check("Named pairs", "white on indigo 500 (hero text)", white, P("--p-indigo-500"), 4.5);
check("Named pairs", "indigo 800 on white (links, prices)", P("--p-indigo-800"), white, 4.5);
check("Named pairs", "indigo 800 on cool white", P("--p-indigo-800"), P("--p-lav-50"), 4.5);
check("Named pairs", "indigo 800 on raised", P("--p-indigo-800"), P("--p-lav-100"), 4.5);
check("Named pairs", "ink on lavender band", P("--p-ink"), P("--p-lav-200"), 4.5);
check("Named pairs", "white on night 900", white, P("--p-night-900"), 4.5);
check("Named pairs", "spark on night 900 (accent text, links)", P("--p-spark-400"), P("--p-night-900"), 4.5);
check("Named pairs", "spark on night 800", P("--p-spark-400"), P("--p-night-800"), 4.5);
check("Named pairs", "white on night 800", white, P("--p-night-800"), 4.5);
check("Named pairs", "ink on spark 400 (if used as a fill)", P("--p-ink"), P("--p-spark-400"), 4.5);

// ---- decorative shapes sit behind big headlines only: lightest stop of each shape that can sit under text must keep 3:1 (large text)
for (const [n, c] of [["capsule lightest stop", "#6560e0"], ["capsule middle stop", "#5350d6"], ["capsule darkest stop", "#4540c6"]]) {
  check("Under-text shapes", `white headline over ${n}`, white, parse(c), 4.5);
}
// the spark underline on indigo is decoration (not text): documented, not checked.

export function report() {
  return { rows, failures };
}

function markdown() {
  const groups = [...new Set(rows.map((r) => r.group))];
  let md = "# Colour contrast matrix (generated)\n\nGenerated by `scripts/colour-report.mjs` from `src/styles/tokens.css`. Do not edit by hand. Rules: WCAG 2.x, text 4.5:1, UI components and focus ring 3:1. A row is **pass** only if its ratio is at or above its minimum.\n\n";
  md += `Result: **${rows.length - failures.length} of ${rows.length} checks pass, ${failures.length} fail.**\n`;
  for (const g of groups) {
    md += `\n## ${g}\n\n| Pair | Foreground | Background | Ratio | Min | |\n|---|---|---|---:|---:|:-:|\n`;
    for (const r of rows.filter((x) => x.group === g)) md += `| ${r.label} | \`${r.fg}\` | \`${r.bg}\` | ${r.ratio.toFixed(2)} | ${r.min} | ${r.ok ? "pass" : "**FAIL**"} |\n`;
  }
  return md;
}

if (process.argv[1] && process.argv[1].endsWith("colour-report.mjs")) {
  writeFileSync(new URL("../docs/COLOUR_CONTRAST_MATRIX.md", import.meta.url), markdown());
  console.log(`${rows.length - failures.length}/${rows.length} pass`);
  for (const f of failures) console.log("FAIL", f);
  process.exit(failures.length ? 1 : 0);
}
