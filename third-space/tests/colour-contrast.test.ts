import { describe, expect, it } from "vitest";
import { report } from "../scripts/colour-report.mjs";

// Every text and UI colour pair in src/styles/tokens.css, resolved per surface (page, each band, cards inside bands).
// If a token change drops a pair below WCAG (text 4.5:1, UI 3:1), this fails the build.
describe("colour contrast (WCAG 2.x, from tokens.css)", () => {
  const { rows, failures } = report();

  it("checks a meaningful number of pairs", () => {
    expect(rows.length).toBeGreaterThan(100);
  });

  it("has no failing pair", () => {
    expect(failures).toEqual([]);
  });

  it("keeps the headline pairings above their minimum", () => {
    const find = (label: string) => rows.find((r) => r.label === label);
    expect(find("white on indigo 500 (hero text)")!.ratio).toBeGreaterThanOrEqual(4.5);
    expect(find("indigo 800 on white (links, prices)")!.ratio).toBeGreaterThanOrEqual(4.5);
    expect(find("spark on night 900 (accent text, links)")!.ratio).toBeGreaterThanOrEqual(4.5);
  });
});

// Design-QA rules: no hand-typed colours or opacity-dimmed text in the shared styles.
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("design-QA conformance (static)", () => {
  const read = (f: string) => readFileSync(join(__dirname, "..", f), "utf8");
  it("globals.css and glass-shapes use palette tokens, never hex literals", () => {
    for (const f of ["src/app/globals.css", "src/components/glass-shapes.tsx"]) {
      expect(read(f).match(/#[0-9a-fA-F]{6}\b/g) ?? [], f).toEqual([]);
    }
  });
  it("tokens.css only declares hex in the --p-* palette block, and the two band text tokens use palette vars", () => {
    const lines = read("src/styles/tokens.css").split("\n").filter((l) => /#[0-9a-fA-F]{6}\b/.test(l) && !/^\s*--p-/.test(l) && !/^\s*\/?\*/.test(l.trim()));
    expect(lines).toEqual([]);
  });
  it("selected mode tabs are brand indigo (identity colour is the dot only)", () => {
    expect(read("src/app/globals.css")).not.toMatch(/\.ts-tab\[data-mode="[a-z]+"\]\[aria-selected="true"\]/);
  });
  it("Opening-soon chip carries no opacity class", () => {
    expect(read("src/components/mode-services.tsx")).not.toMatch(/opacity-\d+/);
  });
  it("shadows come from one colour", () => {
    expect(read("src/styles/tokens.css")).not.toMatch(/--elev-\d:[^;]*rgba\(/);
  });
});
