import { expect, test } from "@playwright/test";
import { isOpen } from "./helpers";

// Podyx design-system audit, applied to THIRD SPACE (owner, 4 Dec 2026). These are the rules that can be checked in a browser.
// Each threshold below is what the site actually achieves today; it is never loosened to make a run pass.

test.beforeEach(({}, info) => test.skip(isOpen(info), "runs once, on the gate-closed server"));

const PAGES = ["/", "/features", "/pricing", "/about", "/podcast-studio", "/faqs", "/contact", "/gallery", "/visit"];

test.describe("D-04 one starting price", () => {
  test("every 'From ₹N' on every page is the same number (the minimum booking price)", async ({ page }) => {
    const seen = new Map<string, string[]>();
    for (const path of PAGES) {
      await page.goto(path);
      const text = await page.locator("body").innerText();
      for (const m of text.matchAll(/\bfrom\s+(₹\s?[\d,]+)/gi)) {
        const price = m[1].replace(/\s/g, "");
        seen.set(price, [...(seen.get(price) ?? []), path]);
      }
    }
    expect([...seen.keys()], `starting prices found: ${JSON.stringify([...seen])}`).toEqual(["₹799"]);
    // The price must actually be shown on the home page, the sticky bar and the pricing page.
    for (const path of ["/", "/pricing"]) expect(seen.get("₹799")).toContain(path);
  });
});

test.describe("D-03 governed call-to-action labels", () => {
  const RETIRED = ["Book this", "Book", "Visit the room", "Visit the room for free", "See the plan", "Ye book karein"];
  const PRIMARY_ALLOWED = ["Book now", "See all prices", "Visit the space free", "Contact", "Learn more", "Chat on WhatsApp", "Get directions"];

  test("retired labels are gone and primary links use the governed set", async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      const labels = (await page.locator("a.ts-btn, button.ts-btn").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
      for (const l of labels) expect(RETIRED, `${path}: "${l}" is a retired CTA label`).not.toContain(l);
      const primary = (await page.locator("a.ts-btn-primary").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
      for (const l of primary) {
        const ok = PRIMARY_ALLOWED.includes(l) || /^See all prices · From/.test(l);
        expect(ok, `${path}: primary link "${l}" is not in the governed set ${PRIMARY_ALLOWED.join(" | ")}`).toBe(true);
      }
    }
  });
});

const PX = (v: string) => parseFloat(v);

test.describe("D-01 one section-title size", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  test("every visible H2 on a page has the same size (card titles are h3)", async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      const sizes = await page.evaluate(() =>
        [...document.querySelectorAll("h2")].filter((h) => (h as HTMLElement).offsetParent && !h.closest(".sr-only")).map((h) => getComputedStyle(h).fontSize),
      );
      expect([...new Set(sizes)].length, `${path}: h2 sizes ${JSON.stringify(sizes)}`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("D-10 background alternation", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  test("no three padded sections in a row share a background", async ({ page }) => {
    for (const path of ["/", "/features", "/pricing", "/about", "/podcast-studio", "/visit"]) {
      await page.goto(path);
      const bgs = await page.evaluate(() =>
        [...(document.getElementById("main")?.children ?? [])]
          .filter((s) => parseFloat(getComputedStyle(s).paddingTop) >= 48)
          .map((s) => {
            const c = getComputedStyle(s).backgroundColor;
            return c === "rgba(0, 0, 0, 0)" ? "rgb(255, 255, 255)" : c;
          }),
      );
      for (let i = 2; i < bgs.length; i++) {
        expect(!(bgs[i] === bgs[i - 1] && bgs[i] === bgs[i - 2]), `${path}: sections ${i - 1} to ${i + 1} share ${bgs[i]} (${bgs.join(" | ")})`).toBe(true);
      }
    }
  });
});

test.describe("D-08, D-06, D-09, D-11 token sets", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  test("radius is 8 / 12 / 20 / pill / circle; shadows are elevation 1-3 plus one ring; z-index and motion use the scale", async ({ page }) => {
    const radii = new Set<string>();
    const shadows = new Set<string>();
    const zs = new Set<string>();
    const durs = new Set<string>();
    for (const path of PAGES) {
      await page.goto(path);
      const r = await page.evaluate(() => {
        const out = { radii: [] as string[], shadows: [] as string[], zs: [] as string[], durs: [] as string[] };
        for (const e of document.body.querySelectorAll("*")) {
          if (e.closest("svg")) continue;
          const cs = getComputedStyle(e);
          if (cs.borderTopLeftRadius !== "0px") out.radii.push(cs.borderTopLeftRadius);
          if (cs.boxShadow !== "none") out.shadows.push(cs.boxShadow);
          if (cs.position !== "static" && cs.zIndex !== "auto") out.zs.push(cs.zIndex);
          for (const d of cs.transitionDuration.split(",")) if (d.trim() !== "0s") out.durs.push(d.trim());
        }
        return out;
      });
      r.radii.forEach((x) => radii.add(PX(x) >= 999 ? "pill" : x));
      // Tailwind composes shadows from empty ring/inset layers; drop the transparent layers before comparing.
      r.shadows.forEach((x) => shadows.add(x.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px,? ?/g, "").trim()));
      r.zs.forEach((x) => zs.add(x));
      r.durs.forEach((x) => durs.add(x));
    }
    const radiusOk = new Set(["8px", "12px", "20px", "pill", "50%"]);
    expect([...radii].filter((x) => !radiusOk.has(x)), "radius values outside 8/12/20/pill/50%").toEqual([]);
    expect(shadows.size, `distinct shadows: ${[...shadows].join(" || ")}`).toBeLessThanOrEqual(4);
    expect([...zs].filter((x) => !["0", "10", "20", "40", "50", "60", "1", "2"].includes(x)), "z-index outside the scale").toEqual([]);
    expect([...durs].filter((x) => !["0.15s", "0.25s", "0.4s"].includes(x)), "durations outside 150/250/400 ms").toEqual([]);
  });
});

test.describe("D-05 tap targets", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("footer and price-list links are at least 44 px tall", async ({ page }) => {
    for (const path of ["/", "/pricing"]) {
      await page.goto(path);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("footer a, #prices a")]
          .filter((e) => (e as HTMLElement).offsetParent && !e.className.toString().includes("ts-btn"))
          .map((e) => ({ t: (e.textContent ?? "").trim().slice(0, 24), h: Math.round(e.getBoundingClientRect().height), w: Math.round(e.getBoundingClientRect().width) }))
          .filter((x) => x.h < 44 || x.w < 44),
      );
      expect(small, `${path}: links under 44 px`).toEqual([]);
    }
  });
});
