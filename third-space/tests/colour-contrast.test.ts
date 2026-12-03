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
