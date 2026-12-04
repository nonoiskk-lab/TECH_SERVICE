import { expect, test } from "@playwright/test";

test("Hinglish toggle switches copy and persists", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-IN");
  await page.getByTestId("locale-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi-Latn");
  await expect(page.getByRole("heading", { name: "Aapke aane se pehle sab tay" })).toBeVisible();
  await page.goto("/policies");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rules aur Policies");
  await page.getByTestId("locale-toggle").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rules & Policies");
});

test("enquiry form creates a lead", async ({ page }) => {
  await page.goto("/contact?utm_source=instagram&utm_campaign=launch");
  await page.getByTestId("enquiry-purpose").selectOption("corporate");
  await page.getByTestId("enquiry-name").fill("Test Guest");
  await page.getByTestId("enquiry-phone").fill("9876543210");
  await page.getByTestId("enquiry-message").fill("Team offsite for 4 people");
  await page.getByTestId("enquiry-submit").click();
  await expect(page.getByTestId("enquiry-success")).toBeVisible();
  const cookies = await page.context().cookies();
  const ft = cookies.find((c) => c.name === "ts_ft");
  expect(decodeURIComponent(ft!.value)).toContain("instagram");
});

test("WhatsApp button opens wa.me with prefilled text", async ({ page }) => {
  await page.goto("/");
  const href = await page.getByTestId("whatsapp-float").getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/919031627292\?text=/);
});

test("no horizontal scroll and 44px tap targets on key pages", async ({ page }) => {
  for (const path of ["/", "/podcast-studio", "/book", "/contact"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} overflows`).toBeLessThanOrEqual(0);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main a.ts-btn, main button")]
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height < 44).length,
    );
    expect(small, `${path} has buttons under 44px`).toBe(0);
  }
});

test("enquiry form shows a designed error state (red border, message, aria-invalid) and creates no lead", async ({ page }) => {
  await page.goto("/contact");
  await page.getByTestId("enquiry-name").fill("A");
  await page.getByTestId("enquiry-phone").fill("12345");
  await page.getByTestId("enquiry-submit").click();
  const name = page.getByTestId("enquiry-name");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("enquiry-name-error")).toHaveAttribute("role", "alert");
  await expect(page.getByTestId("enquiry-phone-error")).toBeVisible();
  await expect(name).toHaveCSS("border-top-color", "rgb(147, 42, 36)"); // red-700
  await expect(page.getByTestId("enquiry-success")).toHaveCount(0);
});

test("selected room tab is brand indigo; the identity colour stays a dot", async ({ page }) => {
  await page.goto("/");
  const tab = page.getByTestId("mode-tab-theatre");
  await tab.click();
  await expect(tab).toHaveCSS("background-color", "rgb(91, 92, 226)"); // indigo-500
  await expect(tab).toHaveCSS("border-top-color", "rgb(91, 92, 226)");
  await expect(tab.locator(".ts-dot")).toHaveCSS("background-color", "rgb(228, 87, 46)"); // ember-500, dot only
});
