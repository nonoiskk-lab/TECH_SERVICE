import { expect, test } from "@playwright/test";
import { adminLogin, bookPodcast, createStaffAccount, isOpen, setStaffPassword, staffLogin } from "./helpers";

test.describe("Booking software (admin)", () => {
  test.beforeEach(({}, info) => test.skip(isOpen(info), "admin flows run once, on the gate-closed server"));

  test("admin needs a login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.getByTestId("login-email").fill("intruder@thirdspace.test");
    await page.getByTestId("admin-login-password").fill("wrong-password");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("admin-login").getByRole("alert")).toHaveText("Wrong email or password.");
  });

  test("account setup never reveals whether an email has an account", async ({ page }) => {
    await page.goto("/admin/setup");
    // Step 1 never reveals whether the email has an account; a made-up email still gets the same message...
    await page.getByTestId("setup-email").fill("intruder@thirdspace.test");
    await page.getByTestId("setup-send-code").click();
    await expect(page.getByTestId("admin-setup")).toContainText("If that email has an admin account");
    // ...but there is no real code waiting for it, so even the test's own mock code is wrong for this email.
    await page.getByTestId("setup-code").fill("123456");
    await page.getByTestId("setup-password").fill("some-long-enough-password");
    await page.getByTestId("setup-confirm").click();
    await expect(page.getByTestId("admin-setup").getByRole("alert")).toHaveText("Wrong or expired code.");
  });

  test("setting a new password signs that account out everywhere else at once", async ({ page, browser }) => {
    const email = `pwreset${Date.now().toString(36)}@thirdspace.test`;
    await createStaffAccount(email);
    await setStaffPassword(email);
    await staffLogin(page, email);
    await expect(page).toHaveURL(/\/admin$/);

    // A second session for the same account sets a brand new password via /admin/setup.
    const other = await browser.newPage({ baseURL: "http://localhost:3100" });
    await other.goto("/admin/setup");
    await other.getByTestId("setup-email").fill(email);
    await other.getByTestId("setup-send-code").click();
    await other.getByTestId("setup-code").fill("123456");
    await other.getByTestId("setup-password").fill("a-brand-new-password-1");
    await other.getByTestId("setup-confirm").click();
    await expect(other).toHaveURL(/\/admin$/);
    await other.close();

    // The first session's cookie is still the old one, but the password it was issued under is gone.
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("check-in records only '18+ verified', balance, and the acceptance record", async ({ page }) => {
    const id = await bookPodcast(page, 6);
    await adminLogin(page);
    await page.goto(`/admin/bookings/${id}`);
    await expect(page.getByTestId("acceptance")).toContainText("Mandatory Customer Declaration");
    await expect(page.getByTestId("acceptance")).toContainText("Policy pack version: 2.0");
    // Check-in refuses without the ID confirmation.
    await page.getByTestId("checkin").getByRole("button", { name: "Check in" }).click();
    await expect(page.getByTestId("checkin").getByRole("alert")).toContainText("photo ID");
    await page.getByTestId("age-count").fill("2");
    await page.getByTestId("id-seen").check();
    await page.getByTestId("checkin").getByRole("button", { name: "Check in" }).click();
    await expect(page.getByTestId("age-state")).toHaveText(/18\+ verified for 2 of 2/);
    await page.getByTestId("balance-paid").click();
    await expect(page.getByTestId("balance-state")).toContainText("paid");
    await page.goto(`/admin/audit?q=${id}`);
    await expect(page.getByTestId("audit-rows")).toContainText("booking.checked_in");
    await expect(page.getByTestId("audit-rows")).toContainText("booking.balance_paid");
    await expect(page.getByTestId("audit-rows")).not.toContainText("9876543210");
  });

  test("stop session opens an incident; incident register keeps updates", async ({ page }) => {
    const id = await bookPodcast(page, 7);
    await adminLogin(page);
    await page.goto(`/admin/bookings/${id}`);
    const stop = page.getByTestId("stop");
    await stop.getByRole("combobox").first().selectOption("prohibited_item");
    await stop.locator("textarea").fill("Guest lit a cigarette in the studio after a reminder.");
    await stop.getByRole("button", { name: /Stop session/ }).click();
    await expect(page.getByTestId("incident-record")).toContainText("Session stopped");
    await expect(page.getByTestId("incident-record")).toContainText(id);
    await page.getByLabel("Note (appended, never overwritten)").fill("CCTV clip saved.");
    await page.getByLabel("Evidence preserved").check();
    await page.getByRole("button", { name: "Save update" }).click();
    await expect(page.getByTestId("incident-record")).toContainText("CCTV clip saved.");
    await page.goto(`/admin/bookings/${id}`);
    await expect(page.getByText("stopped", { exact: true }).first()).toBeVisible();
  });

  test("blocking time removes those slots from the public booking page", async ({ page, request }) => {
    await adminLogin(page);
    const day = new Date(Date.now() + 45 * 86400_000).toISOString().slice(0, 10);
    await page.goto(`/admin/slots?date=${day}`);
    const form = page.getByTestId("block-form");
    await form.getByLabel("Space").selectOption("studio");
    await form.getByLabel("From").fill("10:00");
    await form.getByLabel("To").fill("14:00");
    await form.getByLabel("Reason").fill("Deep clean");
    await form.getByRole("button", { name: "Block" }).click();
    await expect(form.getByRole("status")).toContainText("Blocked");
    const slots = (await (await request.get(`/api/availability?date=${day}&packageId=podcast`)).json()).slots as { start: string; status: string }[];
    expect(slots.find((s) => s.start.includes("T10:00"))!.status).toBe("blocked");
    expect(slots.find((s) => s.start.includes("T14:30"))!.status).toBe("available");
  });

  test("confirmation messages are queued for staff to send", async ({ page }) => {
    const id = await bookPodcast(page, 8);
    await adminLogin(page);
    await page.goto("/admin/notifications");
    await expect(page.getByTestId("notification-rows")).toContainText(id);
  });
});
