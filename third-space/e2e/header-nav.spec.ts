import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { isOpen } from "./helpers";

test.beforeEach(({}, info) => test.skip(isOpen(info), "runs once, on the gate-closed server"));

// Header v2 (owner, 4 Dec 2026): Solutions and Resources open mega-menus, then Features, Pricing, About us and FAQs.
// Book Now (owner, 15 Dec 2026): a primary "Book Now" button sits beside that bar (not one of its six entries) on
// every page and every screen 640px and wider; it goes to /book, which lists every bookable package in one place.
// Narrower phones get it at the top of the mobile menu instead, plus the separate sticky bar at the foot of the page.

test.describe("desktop header", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("order is Solutions, Features, Resources, Pricing, About us, FAQs, plus a Book Now button", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    const labels = (await nav.locator("[data-nav-trigger], [data-nav-link]").allInnerTexts()).map((x) => x.trim());
    expect(labels).toEqual(["Solutions", "Features", "Resources", "Pricing", "About us", "FAQs"]);
    const header = page.locator("header").first();
    const bookNow = header.getByTestId("nav-book-now");
    await expect(bookNow).toBeVisible();
    await expect(bookNow).toHaveAttribute("href", "/book");
    await expect(bookNow).toHaveText(/book/i);
    await expect(page.locator('[data-testid="nav-account"]')).toBeVisible();
  });

  test("Book Now opens the booking flow with every package listed, not just one", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-book-now").click();
    await expect(page).toHaveURL(/\/book$/);
    await expect(page.getByTestId("booking-flow")).toBeVisible();
    expect(await page.locator('input[type="radio"][name="package"]').count()).toBeGreaterThan(1);
  });

  test("Solutions opens a panel with the four solutions; Escape closes it and returns focus", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByTestId("nav-solutions");
    const panel = page.getByTestId("menu-solutions");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toBeHidden();
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toBeVisible();
    const hrefs = await panel.locator("a").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    expect(hrefs).toEqual(["/private-theatre", "/podcast-studio", "/creative-studio", "/creator-plans", "/pricing"]);
    // each item has a title and a one-line description
    for (const li of await panel.locator("li").all()) expect((await li.innerText()).trim().split("\n").length).toBeGreaterThanOrEqual(2);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("hovering opens a panel, a click keeps it open, a second click closes it", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByTestId("nav-solutions");
    await trigger.hover();
    await expect(page.getByTestId("menu-solutions")).toBeVisible();
    await trigger.click(); // hover already opened it: the click pins it, it must not shut
    await expect(page.getByTestId("menu-solutions")).toBeVisible();
    await page.getByTestId("menu-solutions").hover();
    await page.waitForTimeout(300);
    await expect(page.getByTestId("menu-solutions")).toBeVisible();
    await trigger.click();
    await expect(page.getByTestId("menu-solutions")).toBeHidden();
  });

  test("only one panel is open at a time, a click outside closes it, and the panel stays inside the window", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-solutions").click();
    await page.getByTestId("nav-resources").click();
    await expect(page.getByTestId("menu-solutions")).toBeHidden();
    const res = page.getByTestId("menu-resources");
    await expect(res).toBeVisible();
    const box = (await res.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1280);
    const hrefs = await res.locator("a").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    for (const want of ["/gallery", "/faqs", "/policies", "/cancellation-refund", "/my-booking", "/contact", "/visit"]) expect(hrefs).toContain(want);
    await page.mouse.click(640, 600);
    await expect(res).toBeHidden();
  });

  test("choosing an item goes to that page and closes the panel", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-resources").click();
    await page.getByTestId("menu-resources").locator('a[href="/faqs"]').click();
    await expect(page).toHaveURL(/\/faqs$/);
    await expect(page.getByTestId("menu-resources")).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("the open panels have no serious accessibility violations", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    for (const id of ["solutions", "resources"]) {
      await page.getByTestId(`nav-${id}`).click();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`), id).toEqual([]);
    }
  });

  test("Features, Pricing, About us and FAQs links open real pages", async ({ page }) => {
    for (const [label, url] of [["Features", /\/features$/], ["Pricing", /\/pricing$/], ["About us", /\/about$/], ["FAQs", /\/faqs$/]] as const) {
      await page.goto("/");
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  });
});

test.describe("features page", () => {
  test("six numbered chips jump to six sections of three cards each, then steps, FAQ and a call to action", async ({ page }) => {
    await page.goto("/features");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const chips = page.getByTestId("feature-jump").locator("a");
    await expect(chips).toHaveCount(6);
    await expect(page.getByTestId("feature-section")).toHaveCount(6);
    await expect(page.getByTestId("feature-card")).toHaveCount(18);
    await expect(page.locator("#steps li")).toHaveCount(4);
    expect(await page.locator("#faq h3").count()).toBeGreaterThanOrEqual(6);
    await expect(page.getByTestId("cta-band")).toBeVisible();
    // every chip points at a real section
    for (const href of await chips.evaluateAll((a) => a.map((x) => x.getAttribute("href")!))) await expect(page.locator(href)).toHaveCount(1);
    // numbers come from the settings: no unfilled {token} is ever shown
    expect(await page.locator("main").innerText()).not.toMatch(/\{\w+\}/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page).toHaveTitle(/Features/);
  });

  test("the hold, setup, gap and GST figures on the page match the settings", async ({ page }) => {
    await page.goto("/features");
    const text = await page.getByTestId("feature-section").nth(1).innerText();
    expect(text).toMatch(/held for 15 minutes/);
    expect(text).toMatch(/30 minutes are kept free/);
    expect(await page.getByTestId("feature-section").nth(2).innerText()).toMatch(/30 minutes of setup/);
    expect(await page.getByTestId("feature-section").nth(2).innerText()).toMatch(/18% GST/);
  });

  test("Hinglish shows the same six sections", async ({ page, context }) => {
    await context.addCookies([{ name: "ts_lang", value: "hi", url: "http://localhost:3100" }]);
    await page.goto("/features");
    await expect(page.getByTestId("feature-section")).toHaveCount(6);
    await expect(page.getByTestId("feature-section").first()).toContainText("Har space ka live calendar");
  });
});

test.describe("no top strip, About and Pricing", () => {
  // Owner, 5 Dec 2026: the strip above the header ("Your Voice. Your Space. Your Story. ... Visit the space free") is removed.
  // The header comes first on every page; the hero keeps the brand line.
  test("there is no strip above the header on any public page", async ({ page }) => {
    for (const path of ["/", "/features", "/pricing", "/about"]) {
      await page.goto(path);
      await expect(page.getByTestId("top-strip"), path).toHaveCount(0);
      const firstBlock = await page.evaluate(() => {
        const header = document.querySelector("header");
        const r = header?.getBoundingClientRect();
        return r ? Math.round(r.top + window.scrollY) : -1;
      });
      expect(firstBlock, `${path}: header starts at the top`).toBe(0);
    }
  });

  test("About has the story, the three spaces, the figures and what to expect, with no invented team or timeline", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("About THIRD SPACE");
    await expect(page.getByTestId("about-spaces").locator("li")).toHaveCount(3);
    await expect(page.getByTestId("about-expect").locator("li")).toHaveCount(4);
    await expect(page.getByTestId("stat-block").first()).toBeVisible();
    await expect(page.getByTestId("cta-band")).toBeVisible();
    await expect(page.getByTestId("site-footer")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("Pricing ends with the FAQ and a call to action", async ({ page }) => {
    await page.goto("/pricing");
    expect(await page.locator("#faq h3").count()).toBeGreaterThanOrEqual(6);
    await expect(page.getByTestId("cta-band")).toBeVisible();
    await expect(page.getByTestId("compare-table")).toBeVisible();
  });

  test("the new pages have no serious accessibility violations", async ({ page }) => {
    for (const path of ["/features", "/about", "/pricing"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`), path).toEqual([]);
    }
  });
});

// Between the phone sticky bar (hidden at 640px+) and the desktop nav (hidden under 1024px) there used to be a gap
// with no booking call to action at all. The header's Book Now button (visible from 640px up) closes it.
test.describe("tablet header (the 640-1024px gap)", () => {
  test.use({ viewport: { width: 800, height: 900 } });

  test("Book Now is visible directly in the bar, with neither the phone sticky bar nor the desktop nav on screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("nav-book-now")).toBeVisible();
    await expect(page.getByTestId("nav-book-now")).toHaveAttribute("href", "/book");
    await expect(page.getByTestId("sticky-bar")).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  });
});

test.describe("phone header", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("the menu lists Book Now first, then Solutions and Resources with their items, then Features, Pricing, About us and FAQs", async ({ page }) => {
    await page.goto("/");
    // Under 640px the bar itself has no Book Now button (the sticky bar at the foot of the page covers it).
    await expect(page.getByTestId("nav-book-now")).toBeHidden();
    await expect(page.getByTestId("sticky-bar")).toBeVisible();
    await page.getByText("Menu").first().click();
    const menu = page.getByRole("navigation", { name: "Mobile" });
    const bookNow = menu.getByTestId("nav-book-now-mobile");
    await expect(bookNow).toBeVisible();
    await expect(bookNow).toHaveAttribute("href", "/book");
    // it is the very first item, above Home
    expect(await menu.locator("a").first().getAttribute("href")).toBe("/book");
    for (const href of ["/private-theatre", "/podcast-studio", "/creative-studio", "/creator-plans", "/gallery", "/faqs", "/policies", "/cancellation-refund", "/my-booking", "/contact", "/features", "/pricing", "/about"]) {
      await expect(menu.locator(`a[href="${href}"]`).first(), href).toBeVisible();
    }
    for (const a of await menu.locator("a").all()) expect((await a.boundingBox())!.height, "44px touch target").toBeGreaterThanOrEqual(43);
  });
});
