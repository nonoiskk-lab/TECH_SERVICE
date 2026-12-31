import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AA, contrastRatio } from "../src/lib/contrast";

const read = (f: string) => readFileSync(join(__dirname, "..", f), "utf8");
const tokens = read("src/styles/tokens.css");
const hexOf = (name: string) => {
  const m = new RegExp(`--p-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(tokens);
  if (!m) throw new Error(`token --p-${name} not found`);
  return m[1].toLowerCase();
};

const STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"];

describe("Phase 2 indigo ramp 50 to 900", () => {
  it("has every step in tokens.css, from light to dark", () => {
    const lum = STEPS.map((s) => contrastRatio(hexOf(`indigo-${s}`), "#000000"));
    expect(lum).toEqual([...lum].sort((a, b) => b - a)); // each step darker than the one before
  });

  it("the style guide lists the same hex values as tokens.css", () => {
    const page = read("src/app/admin/(panel)/design/page.tsx");
    for (const s of STEPS) {
      expect(page, `step ${s}`).toContain(`["${s}", "${hexOf(`indigo-${s}`)}"]`);
    }
  });

  it("documents the usual pairs at WCAG AA, with the numbers", () => {
    // text and links on white: 700 to 900
    for (const s of ["700", "800", "900"]) expect(contrastRatio(hexOf(`indigo-${s}`), "#ffffff"), `indigo ${s} on white`).toBeGreaterThanOrEqual(AA.text);
    // button: white on the 500 fill, and on hover 600 and pressed 800
    for (const s of ["500", "600", "800"]) expect(contrastRatio("#ffffff", hexOf(`indigo-${s}`)), `white on indigo ${s}`).toBeGreaterThanOrEqual(AA.text);
    // surfaces 50 to 200 carry ink text, and indigo 800 text
    for (const s of ["50", "100", "200"]) {
      expect(contrastRatio(hexOf("ink"), hexOf(`indigo-${s}`)), `ink on indigo ${s}`).toBeGreaterThanOrEqual(AA.text);
      expect(contrastRatio(hexOf("indigo-800"), hexOf(`indigo-${s}`)), `indigo 800 on indigo ${s}`).toBeGreaterThanOrEqual(AA.text);
    }
    // the focus ring (indigo 800) is a UI boundary on white and on the cool-white canvas
    expect(contrastRatio(hexOf("indigo-800"), "#ffffff")).toBeGreaterThanOrEqual(AA.ui);
    expect(contrastRatio(hexOf("indigo-800"), hexOf("indigo-50"))).toBeGreaterThanOrEqual(AA.ui);
  });

  it("the weak pairs are the ones the style guide marks as not for small text", () => {
    // indigo 400 on white and 300 on white are NOT text colours
    expect(contrastRatio(hexOf("indigo-400"), "#ffffff")).toBeLessThan(AA.text);
    expect(contrastRatio(hexOf("indigo-300"), "#ffffff")).toBeLessThan(AA.large);
  });

  it("indigo 500 keeps its distance from podyx blue #2449ef (hue, saturation and lightness all differ)", () => {
    const hsl = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const l = (max + min) / 2;
      const d = max - min;
      const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return { h: (h * 60 + 360) % 360, s: sat * 100, l: l * 100 };
    };
    const ours = hsl(hexOf("indigo-500"));
    const theirs = hsl("#2449ef");
    expect(Math.abs(ours.h - theirs.h)).toBeGreaterThanOrEqual(8);
    expect(Math.abs(ours.s - theirs.s)).toBeGreaterThanOrEqual(10);
    expect(Math.abs(ours.l - theirs.l)).toBeGreaterThanOrEqual(6);
  });
});

describe("Phase 2 typography: Latin display face with a Devanagari companion", () => {
  const css = read("src/app/globals.css");
  const layout = read("src/app/layout.tsx");
  it("the heading stack falls back to Poppins, which is loaded with its Devanagari subset", () => {
    expect(css).toMatch(/--font-heading:\s*var\(--font-bricolage\),\s*var\(--font-poppins\)/);
    expect(layout).toMatch(/Poppins\(\{[^}]*subsets:\s*\["latin",\s*"devanagari"\]/);
  });
  it("the body stack is Poppins (Latin and Devanagari) and neither face is Inter", () => {
    expect(css).toMatch(/--font-sans:\s*var\(--font-poppins\)/);
    expect(layout).not.toMatch(/Inter\(/);
  });
});

describe("Phase 2 component layer", () => {
  const css = read("src/app/globals.css");
  const block = css.slice(css.indexOf("Phase 2 component layer"));
  it("uses no hex colour and keeps the focus ring on one token", () => {
    expect(block.match(/#[0-9a-fA-F]{3,6}\b/g) ?? []).toEqual([]);
    expect(read("src/styles/tokens.css")).toMatch(/--ts-focus-ring:\s*2px solid var\(--ts-ring\)/);
  });
  it("shimmer and spinner only run when motion is allowed", () => {
    expect(block).toMatch(/prefers-reduced-motion: no-preference\) \{ \.ts-skeleton \{ animation/);
    expect(block).toMatch(/prefers-reduced-motion: no-preference\) \{ \.ts-btn\[data-loading="true"\]::after \{ animation/);
  });
});
