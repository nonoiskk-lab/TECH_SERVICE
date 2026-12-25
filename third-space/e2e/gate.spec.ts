import { expect, test } from "@playwright/test";
import { acceptTerms, addTitle, chooseDate, fillDetailsAndVerify, firstAvailableSlot, isOpen, openTerms } from "./helpers";

test.describe("Legal Gate closed", () => {
  test.beforeEach(({}, info) => test.skip(isOpen(info), "closed-gate only"));

  test("home shows no banner; theatre is coming soon", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("gate-banner")).toHaveCount(0);
    await expect(page.getByTestId("pick-watch")).toContainText("Coming soon");
    await expect(page.getByTestId("from-price")).toHaveText("₹999"); // minimum booking price
  });

  test("watch page shows coming soon, no packages, noindex", async ({ page }) => {
    await page.goto("/private-theatre");
    await expect(page.getByTestId("watch-closed")).toBeVisible();
    await expect(page.locator('[data-testid^="package-theatre"]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const html = await page.content();
    expect(html).not.toMatch(/\b(film|movie|screening|cinema)s?\b/i);
  });

  test("theatre cannot be booked through the API or the SEO page", async ({ request }) => {
    expect((await request.get("/api/availability?date=2026-12-01&packageId=theatre-classic")).status()).toBe(404);
    expect((await request.post("/api/holds", { data: { packageId: "theatre-premium", start: "2026-12-01T18:00:00+05:30" } })).status()).toBe(400);
    expect((await request.get("/private-theatre-in-dhanbad")).status()).toBe(404);
    expect((await request.get("/policies/theatre")).status()).toBe(404);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).not.toContain("/private-theatre");
    expect(sitemap).not.toContain("theatre");
  });

  test("celebrations stay bookable without any screening", async ({ page }) => {
    await page.goto("/celebrations");
    await expect(page.getByTestId("booking-flow")).toBeVisible();
    await expect(page.getByTestId("title-select")).toHaveCount(0);
    await expect(page.getByTestId("price-list")).toHaveCount(0); // price list lives on the home page
    await page.goto("/");
    const list = page.getByTestId("price-list");
    await expect(list).toContainText("Podcast Studio / Content Creation – 2 hours");
    await expect(list).toContainText("₹2,999+");
    await expect(list).toContainText("Small Private Celebration – 1 hour");
    await expect(list).not.toContainText("Premium Cinema");
    await expect(list).not.toContainText("Family Package");
  });
});

test.describe("Legal Gate open", () => {
  test.beforeEach(({}, info) => test.skip(!isOpen(info), "open-gate only"));

  test("theatre appears normally with prices and content rule", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("gate-banner")).toHaveCount(0);
    await expect(page.getByTestId("from-price")).toHaveText("₹999"); // minimum booking price
    await page.goto("/private-theatre");
    await expect(page.getByTestId("package-theatre-classic").getByTestId("package-price")).toHaveText("₹1,999");
    await expect(page.getByTestId("package-theatre-premium").getByTestId("package-price")).toHaveText("₹3,999");
    await expect(page.getByTestId("package-family").getByTestId("package-price")).toHaveText("₹6,999");
    await page.goto("/");
    const list = page.getByTestId("price-list");
    for (const [label, price] of [
      ["Premium Cinema – 3 hours (2 people, +₹499/extra person)", "₹1,999"],
      ["Signature Cinema – 3 hours (2 people, +₹999/extra person)", "₹3,999"],
      ["Podcast Studio / Content Creation – 2 hours", "₹1,499"],
      ["Celebration Package – 3 hours (up to 12 people, no minimum)", "₹2,999+"],
      ["Family Package – 3 hours (max 5 people)", "₹6,999"],
      ["Small Private Celebration – 1 hour (2 people)", "₹999"],
      ["Monthly Creator Plan", "₹4,999"],
    ]) {
      await expect(list.locator("tr", { hasText: label })).toContainText(price);
    }
    await page.goto("/private-theatre");
    await expect(page.getByTestId("content-rule")).toBeVisible();
  });

  test("theatre is flat-priced per movie: runtime no longer changes the price; theatre books with a title", async ({ page }) => {
    const name = await addTitle(page, 45);
    await page.goto("/private-theatre");
    // Both packages are flat 3-hour prices now: a 45-minute title costs the same as a 3-hour one.
    const card = page.getByTestId("title-list").locator("li", { hasText: name }).first();
    await expect(card).toContainText("3h");
    await expect(card.getByTestId("title-price-theatre-classic")).toHaveText("₹1,999");
    await expect(card.getByTestId("title-price-theatre-premium")).toHaveText("₹3,999");
    await page.goto("/book?package=theatre-classic");
    const option = await page.getByTestId("title-select").locator("option", { hasText: name }).getAttribute("value");
    await page.getByTestId("title-select").selectOption(option!);
    await expect(page.getByTestId("session-summary")).toHaveCount(0); // flat price: no per-minute breakdown to show
    await expect(page.getByTestId("extra-guest-note")).toContainText("2 guests");
    await chooseDate(page, 5);
    await page.getByTestId("addon-cake").check();
    await (await firstAvailableSlot(page)).click();
    await fillDetailsAndVerify(page);
    await openTerms(page);
    await expect(page.getByTestId("link-addendum")).toHaveAttribute("href", "/policies/theatre");
    await acceptTerms(page);
    await page.getByTestId("pay-button").click();
    await expect(page.getByTestId("booking-id")).toHaveText(/^TS-/);
  });

  test("extra guests on a flat theatre package add a per-person fee to the total", async ({ page }) => {
    const name = await addTitle(page, 90);
    await page.goto("/book?package=theatre-classic");
    const option = await page.getByTestId("title-select").locator("option", { hasText: name }).getAttribute("value");
    await page.getByTestId("title-select").selectOption(option!);
    // Base price ₹1,999 covers 2 guests; 1 extra guest (3 total) adds ₹499 → ₹2,498 + 18% GST = ₹2,947.64.
    await page.getByTestId("guest-plus").click();
    await page.getByTestId("guest-plus").click();
    await expect(page.getByTestId("guest-count")).toHaveText("3");
    await expect(page.getByTestId("quote-total")).toHaveText("₹2,947.64");
    await expect(page.getByTestId("quote-advance")).toHaveText("₹1,473.82");
    await chooseDate(page, 6);
    await (await firstAvailableSlot(page)).click();
    await fillDetailsAndVerify(page);
    await openTerms(page);
    await acceptTerms(page);
    await page.getByTestId("pay-button").click();
    await expect(page.getByTestId("booking-id")).toHaveText(/^TS-/);
  });
});
