import { expect, test } from "@playwright/test";

// SITE_MODE=booking: the public site is the booking flow. Marketing pages redirect (307) to /book; legal and guest pages stay.

test("home and every marketing page redirect to the booking flow", async ({ request }) => {
  for (const path of ["/", "/private-theatre", "/podcast-studio", "/creative-studio", "/pricing", "/gallery", "/celebrations", "/creator-plans", "/about", "/faqs", "/features", "/podcast-studio-in-dhanbad"]) {
    const r = await request.get(path, { maxRedirects: 0 });
    expect(r.status(), path).toBe(307);
    expect(r.headers()["location"], path).toMatch(/\/book$/);
  }
  const visit = await request.get("/visit", { maxRedirects: 0 });
  expect(visit.status()).toBe(307);
  expect(visit.headers()["location"]).toMatch(/\/contact$/);
});

test("old short links (/watch) still end up on the booking flow", async ({ page }) => {
  await page.goto("/watch");
  await expect(page).toHaveURL(/\/book$/);
});

test("booking, guest, legal and contact pages stay open", async ({ request }) => {
  for (const path of ["/book", "/my-booking", "/account", "/policies", "/privacy", "/terms", "/cancellation-refund", "/contact", "/admin/login"]) {
    const r = await request.get(path, { maxRedirects: 0 });
    expect(r.status(), path).toBeLessThan(400);
  }
});

test("opening the site lands on the booking flow and the header offers booking links only", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/book$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByText("Menu").first().click();
  const menu = page.getByRole("navigation", { name: "Mobile" });
  for (const gone of ["/private-theatre", "/podcast-studio", "/gallery", "/pricing", "/about"]) await expect(menu.locator(`a[href="${gone}"]`)).toHaveCount(0);
  for (const kept of ["/book", "/my-booking", "/account", "/contact", "/policies"]) await expect(menu.locator(`a[href="${kept}"]`)).toHaveCount(1);
  await expect(page.getByTestId("site-footer").locator('a[href="/gallery"]')).toHaveCount(0);
  await expect(page.getByTestId("site-footer").locator('a[href="/policies"]')).toHaveCount(1);
});

test("sitemap lists only the pages that exist in booking-only mode", async ({ request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  expect(body).toContain("/book");
  expect(body).toContain("/policies");
  for (const gone of ["/private-theatre", "/podcast-studio", "/gallery", "/pricing"]) expect(body).not.toContain(gone);
});

test("the booking flow renders on the landing page with its date step", async ({ page }) => {
  await page.goto("/book");
  await expect(page.getByTestId("booking-flow")).toBeVisible();
  await expect(page.getByTestId("date-input")).toBeVisible();
});
