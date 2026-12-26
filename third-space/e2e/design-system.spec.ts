import { expect, test } from "@playwright/test";
import { adminLogin } from "./helpers";

/** The design system's rules, checked on the rendered site (docs/DESIGN_SYSTEM.md v7.1), so a later change cannot quietly break them. */
const px = (v: string) => parseFloat(v);

test("type scale: every section title is the same size, headings use the display font, nothing is below 12 px", async ({ page }) => {
  await page.goto("/");
  const r = await page.evaluate(() => {
    const big = [...document.querySelectorAll("h2")].filter((h) => (h as HTMLElement).offsetParent && parseFloat(getComputedStyle(h).fontSize) > 30).map((h) => getComputedStyle(h).fontSize);
    const h1 = getComputedStyle(document.querySelector("h1")!).fontFamily;
    let min = 99;
    let who = "";
    for (const e of document.querySelectorAll("body *")) {
      const el = e as HTMLElement;
      if (!el.offsetParent && getComputedStyle(el).position !== "fixed") continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 1)) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < min) {
        min = fs;
        who = el.tagName + " " + (el.textContent ?? "").trim().slice(0, 30);
      }
    }
    return { sizes: [...new Set(big)], h1, min, who };
  });
  expect(r.sizes, "all section titles share one size").toHaveLength(1);
  expect(r.h1).toContain("Bricolage");
  expect(r.min, `smallest text: ${r.who}`).toBeGreaterThanOrEqual(12);
});

test("shape, elevation and bands: cards 20 px, pictures 20 px, the footer is the night band, the hero is indigo", async ({ page }) => {
  await page.goto("/");
  const r = await page.evaluate(() => {
    const g = (sel: string) => {
      const e = document.querySelector(sel);
      return e ? getComputedStyle(e) : null;
    };
    return {
      card: g("[data-testid=service-card]")?.borderTopLeftRadius,
      media: g("[data-testid=hero-media] .ts-media")?.borderTopLeftRadius,
      footer: g("[data-testid=site-footer]")?.backgroundColor,
      hero: g("[data-testid=hero]")?.backgroundColor,
      header: g("header.ts-topbar")?.backgroundColor,
    };
  });
  expect(px(r.card ?? "0")).toBe(20);
  expect(px(r.media ?? "0")).toBe(20); // D-08: pictures share the card radius
  expect(r.footer).toBe("rgb(20, 18, 58)");
  expect(r.hero).toBe("rgb(246, 245, 255)"); // Phase 2: light canvas (cool white step)
  expect(r.header).toBe("rgb(255, 255, 255)"); // Phase 2: white header bar with a hairline
});

test("rows and gallery sit on the cool-white band (Phase 2); only the footer stays night", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const bg = await page.evaluate(() => {
    const row = document.querySelector("[data-testid=pick-create] .ts-band-light");
    const gal = document.querySelector("#gallery");
    return { row: row ? getComputedStyle(row).backgroundColor : null, gallery: gal ? getComputedStyle(gal).backgroundColor : null };
  });
  expect(bg.row).toBe("rgb(246, 245, 255)");
  expect(bg.gallery).toBe("rgb(246, 245, 255)");
  // the hero is light now, so its underline is the brand indigo (the spark amber stays on the night and indigo bands)
  const mark = await page.locator("[data-testid=hero] .ts-mark").evaluate((e) => getComputedStyle(e).backgroundImage);
  expect(mark).not.toMatch(/srgb 1 0\.70|255, 180, 84/);
});

test("the style guide is for staff only and renders the real tokens", async ({ page }) => {
  await page.goto("/admin/design");
  await expect(page).toHaveURL(/\/admin\/login/);
  await adminLogin(page);
  await page.goto("/admin/design");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Design system");
  expect(await page.getByTestId("swatches").locator("li").count()).toBeGreaterThanOrEqual(15);
});

test("component library: every component in the light and the dark theme, modal works, touch targets are 44 px", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/design");
  await expect(page.getByTestId("indigo-ramp").locator("tbody tr")).toHaveCount(10);
  for (const theme of ["light", "dark"]) {
    const lib = page.getByTestId(`library-${theme}`);
    await expect(lib).toBeVisible();
    for (const block of ["button", "input-and-select", "checkbox-and-radio", "slot-chip-and-calendar-day-cell", "hold-countdown-banner", "badge-status-and-tabs", "package-card", "accordion", "section-header-and-stat-block", "testimonial-block", "photo-frame-and-device-frame", "toast-modal-action-bar-skeleton"]) {
      await expect(lib.getByTestId(`lib-${block}`), `${theme}: ${block}`).toHaveCount(1);
    }
    // the dark theme really is the night surface
    if (theme === "dark") expect(await lib.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(20, 18, 58)");
  }
  // buttons and form rows are at least 44 px tall
  const small = await page.getByTestId("component-library").evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>(".ts-btn, .ts-input, .ts-chip, .ts-check, .ts-tab")]
      .filter((e) => e.offsetParent)
      .map((e) => ({ cls: e.className, h: e.getBoundingClientRect().height }))
      .filter((x) => x.h < 43.5)
      .map((x) => `${x.cls}: ${x.h}`),
  );
  expect(small, "elements under 44 px").toEqual([]);
  // modal: opens, Escape closes, the opener keeps focus
  const open = page.getByTestId("modal-open").first();
  await open.click();
  await expect(page.getByTestId("modal").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("modal").first()).toBeHidden();
  await expect(open).toBeFocused();
  // disabled and loading buttons are real states: disabled cannot be activated, loading announces busy
  await expect(page.getByTestId("lib-button").first().locator("button[disabled]").first()).toBeDisabled();
  await expect(page.getByTestId("lib-button").first().locator('button[aria-busy="true"]').first()).toBeVisible();
});
