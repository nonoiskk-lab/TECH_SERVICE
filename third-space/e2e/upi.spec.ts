import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { acceptTerms, adminLogin, chooseDate, fillDetailsAndVerify, firstAvailableSlot, setGuests } from "./helpers";

/**
 * UPI and QR mode (PAYMENTS_MODE=upi): the guest pays the venue's UPI ID, gives the transaction ID, and staff confirm that the money
 * arrived. Nothing confirms a booking except a staff member.
 */
const db = new PrismaClient({ datasources: { db: { url: process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test" } } });
test.afterAll(async () => {
  await db.$disconnect();
});
test.describe.configure({ mode: "serial" });

/** A transaction ID that is new on every run, because one ID can be used for one booking only. */
const stamp = Date.now().toString().slice(-9);
const utr = (n: number) => `${stamp}${n}00`.slice(0, 12);

async function toPay(page: Page, offset: number) {
  await page.goto("/book?package=podcast");
  await chooseDate(page, offset);
  await (await firstAvailableSlot(page)).click();
  await expect(page.getByTestId("hold-banner")).toBeVisible();
  await setGuests(page, 2);
  await fillDetailsAndVerify(page);
  await acceptTerms(page, { recording: true });
}

/** Books and lands on the UPI screen. Returns the booking id and the guest's link token. */
async function bookToUpiScreen(page: Page, offset: number) {
  await toPay(page, offset);
  await page.getByTestId("pay-button").click();
  await expect(page.getByTestId("upi-pay")).toBeVisible();
  const id = (await page.getByTestId("booking-id").textContent())!.trim();
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  return { id, token: b.accessToken, booking: b, payment: b.payments.find((p) => p.provider === "upi")! };
}

test("the pay step says it is UPI, then shows a QR code and UPI ID with the exact amount, and holds the slot for the payment window", async ({ page }) => {
  await toPay(page, 42);
  await expect(page.getByTestId("pay-button")).toContainText("Continue to UPI payment");
  await expect(page.getByTestId("pay-upi-note")).toBeVisible();
  await page.getByTestId("pay-button").click();
  await expect(page).toHaveURL(/\/book\/confirmation\/TS-/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Pay by UPI");
  await expect(page.getByTestId("upi-qr")).toBeVisible();
  await expect(page.getByTestId("upi-vpa")).toHaveText("thirdspace.test@okaxis");
  const id = (await page.getByTestId("booking-id").textContent())!.trim();
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  const pay = b.payments.find((p) => p.provider === "upi")!;
  expect(b.status).toBe("pending_payment");
  expect(pay.status).toBe("created");
  expect(pay.amount).toBeGreaterThan(0);
  // the link the QR carries and the "Open my UPI app" button use
  const href = (await page.getByTestId("upi-open").getAttribute("href"))!;
  const q = new URLSearchParams(href.replace("upi://pay?", ""));
  expect(href.startsWith("upi://pay?")).toBe(true);
  expect(q.get("pa")).toBe("thirdspace.test@okaxis");
  expect(q.get("am")).toBe((pay.amount / 100).toFixed(2));
  expect(q.get("cu")).toBe("INR");
  expect(q.get("tn")).toBe(id);
  // the slot is held for the payment window (about 20 minutes), not the 12 hours of the checking window
  const hold = await db.hold.findUniqueOrThrow({ where: { id: b.holdId! } });
  const minutes = (hold.expiresAt.getTime() - Date.now()) / 60_000;
  expect(minutes).toBeGreaterThan(15);
  expect(minutes).toBeLessThan(25);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("a transaction ID is checked, recorded once, extends the hold for staff to check, and does NOT confirm the booking", async ({ page }) => {
  const { id, payment } = await bookToUpiScreen(page, 44);
  const submit = page.getByTestId("upi-submit");
  await expect(submit).toBeDisabled(); // nothing typed yet
  await page.getByTestId("upi-utr").fill("12345");
  await expect(submit).toBeDisabled(); // too short
  await page.getByTestId("upi-utr").fill("ab!@#$%^&*()");
  await submit.click();
  await expect(page.getByTestId("upi-error")).toContainText("does not look like");
  await page.getByTestId("upi-utr").fill(`${utr(1).slice(0, 4)} ${utr(1).slice(4, 8)} ${utr(1).slice(8)}`);
  await submit.click();
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  await expect(page.getByTestId("upi-utr-shown")).toHaveText(utr(1));
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  const pay = b.payments.find((p) => p.id === payment.id)!;
  expect(pay).toMatchObject({ status: "pending", paymentId: `upi:${utr(1)}` });
  expect(b.status).toBe("pending_payment"); // only staff can confirm
  const hold = await db.hold.findUniqueOrThrow({ where: { id: b.holdId! } });
  const hours = (hold.expiresAt.getTime() - Date.now()) / 3600_000;
  expect(hours).toBeGreaterThan(11);
  expect(hours).toBeLessThan(13);
  // a mistake can be corrected before staff check
  await page.getByRole("button", { name: /Send it again/ }).click();
  await page.getByTestId("upi-utr").fill(utr(2));
  await page.getByTestId("upi-submit").click();
  await expect(page.getByTestId("upi-utr-shown")).toHaveText(utr(2));
});

test("a transaction ID cannot be used for two bookings", async ({ page }) => {
  const { payment } = await bookToUpiScreen(page, 46);
  await page.getByTestId("upi-utr").fill(utr(3));
  await page.getByTestId("upi-submit").click();
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  const second = await bookToUpiScreen(page, 48);
  await page.getByTestId("upi-utr").fill(utr(3));
  await page.getByTestId("upi-submit").click();
  await expect(page.getByTestId("upi-error")).toContainText("already used");
  const row = await db.payment.findUniqueOrThrow({ where: { id: second.payment.id } });
  expect(row.status).toBe("created");
  expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).paymentId).toBe(`upi:${utr(3)}`);
});

test("staff see it in the list, confirm it, and the booking and ticket follow; the amount is recorded once", async ({ page, browser }) => {
  const { id, token, payment } = await bookToUpiScreen(page, 50);
  await page.getByTestId("upi-utr").fill(utr(4));
  await page.getByTestId("upi-submit").click();
  await expect(page.getByTestId("upi-pending")).toBeVisible();

  const staff = await browser.newPage({ baseURL: "http://localhost:3104" });
  await adminLogin(staff);
  await staff.goto("/admin");
  await expect(staff.getByTestId("upi-queue-notice")).toBeVisible();
  await staff.goto("/admin/payments");
  const row = staff.getByTestId("upi-row").filter({ hasText: id });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(utr(4));
  await row.getByRole("button", { name: "Money received: confirm" }).click();
  await expect(row).toHaveCount(0); // it leaves the "to check" list once confirmed

  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(b.status).toBe("confirmed");
  expect(b.advancePaid).toBe(payment.amount);
  expect(b.payments.find((p) => p.id === payment.id)?.status).toBe("captured");
  expect(await db.hold.count({ where: { id: b.holdId ?? "none" } })).toBe(0);
  await staff.close();

  // the guest's page now shows the confirmed booking with its check-in ticket
  await page.goto(`/book/confirmation/${id}?t=${token}`);
  await expect(page.getByTestId("ticket")).toBeVisible();
  await expect(page.getByTestId("upi-pay")).toHaveCount(0);
});

test("staff can say the money did not arrive: the booking is cancelled and the slot is free again", async ({ page, browser }) => {
  const { id, booking } = await bookToUpiScreen(page, 52);
  await page.getByTestId("upi-utr").fill(utr(5));
  await page.getByTestId("upi-submit").click();
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  const staff = await browser.newPage({ baseURL: "http://localhost:3104" });
  await adminLogin(staff);
  await staff.goto("/admin/payments");
  const row = staff.getByTestId("upi-row").filter({ hasText: id });
  await row.getByRole("button", { name: "Not received" }).click();
  await expect(row).toHaveCount(0);
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(b.status).toBe("cancelled");
  expect(b.payments.find((p) => p.provider === "upi")?.status).toBe("failed");
  expect(await db.hold.count({ where: { id: booking.holdId ?? "none" } })).toBe(0);
  await staff.close();
});

test("the proof endpoint needs the booking's own token, and is not available when UPI mode is off", async ({ request }) => {
  const bad = await request.post("/api/checkout/upi-proof", { data: { bookingId: "TS-NOPE00", token: "wrong-token-123", utr: "912345678901" } });
  expect(bad.status()).toBe(404);
  const off = await request.post("http://localhost:3102/api/checkout/upi-proof", { data: { bookingId: "TS-NOPE00", token: "wrong-token-123", utr: "912345678901" } });
  expect(off.status()).toBe(404);
});
