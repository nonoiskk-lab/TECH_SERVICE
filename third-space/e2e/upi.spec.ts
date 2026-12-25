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

/** A transaction ID and a phone number that are new on every run: one ID can be used once, and one phone may have one unverified payment. */
const stamp = Date.now().toString().slice(-9);
const utr = (n: number) => `${stamp}${n}00`.slice(0, 12);
const phone = (n: number) => `9${String(Number(stamp) + n).padStart(9, "0").slice(-9)}`;
const CRON = { headers: { authorization: "Bearer e2e-cron-secret" } };

async function toPay(page: Page, offset: number, guestPhone: string) {
  await page.goto("/book?package=podcast");
  await chooseDate(page, offset);
  await (await firstAvailableSlot(page)).click();
  await expect(page.getByTestId("hold-banner")).toBeVisible();
  await setGuests(page, 2);
  await fillDetailsAndVerify(page, guestPhone);
  await acceptTerms(page);
}

/** Books and lands on the UPI screen. Returns the booking id and the guest's link token. */
async function bookToUpiScreen(page: Page, offset: number, guestPhone: string) {
  await toPay(page, offset, guestPhone);
  await page.getByTestId("pay-button").click();
  await expect(page.getByTestId("upi-pay")).toBeVisible();
  const id = (await page.getByTestId("booking-id").textContent())!.trim();
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  return { id, token: b.accessToken, booking: b, payment: b.payments.find((p) => p.provider === "upi")! };
}

/** The transaction-ID step opens with "I have paid" (it also opens by itself when the guest comes back from their UPI app). */
async function openProof(page: Page) {
  const paid = page.getByTestId("upi-paid");
  if (await paid.isVisible()) await paid.click();
  await expect(page.getByTestId("upi-utr")).toBeVisible();
}

async function submitUtr(page: Page, value: string) {
  await openProof(page);
  await page.getByTestId("upi-utr").fill(value);
  await page.getByTestId("upi-submit").click();
}

test("the booking page says UPI only before payment; the pay screen shows QR, exact amount, app links, UPI ID, a live countdown and the expiry rule", async ({ page }) => {
  await toPay(page, 10, phone(1));
  await expect(page.getByTestId("pay-button")).toContainText("Continue to UPI payment");
  await expect(page.getByTestId("pay-upi-only")).toContainText("UPI only");
  await expect(page.getByTestId("pay-upi-only")).toContainText("Cards, net banking and wallets are not accepted yet");
  // the notice sits above the pay button
  const [noteBox, btnBox] = [await page.getByTestId("pay-upi-only").boundingBox(), await page.getByTestId("pay-button").boundingBox()];
  expect(noteBox!.y).toBeLessThan(btnBox!.y);
  // no card, net banking or wallet choice anywhere on the flow
  await expect(page.getByText(/Razorpay|Pay with card|Net ?banking option/i)).toHaveCount(0);
  await page.getByTestId("pay-button").click();
  await expect(page).toHaveURL(/\/book\/confirmation\/TS-/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Pay by UPI");
  // one simple card: who is paid, the amount, the timer, one QR that carries the amount, one pay button
  await expect(page.getByTestId("upi-qr")).toBeVisible();
  await expect(page.getByTestId("upi-qr")).toHaveAttribute("data-qr-source", "bank-amount");
  await expect(page.getByTestId("upi-payee")).toContainText("THIRD SPACE");
  await expect(page.getByTestId("upi-open")).toContainText("Pay ₹");
  // the transaction-ID step and the extra options stay out of the way until asked for
  await expect(page.getByTestId("upi-utr")).toHaveCount(0);
  await expect(page.getByTestId("upi-paid")).toBeVisible();
  await expect(page.getByTestId("upi-copy")).toBeHidden();
  await page.getByTestId("upi-more").locator("summary").click();
  // the venue's printed bank QR is offered there (its UPI ID matches), plus saving the amount QR
  await expect(page.getByTestId("upi-venue-qr")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("upi-save-qr").click()]);
  expect(download.suggestedFilename()).toMatch(/^third-space-upi-TS-.+\.png$/);
  await expect(page.getByTestId("upi-vpa")).toHaveText("thirdspace.test@okaxis");
  const id = (await page.getByTestId("booking-id").textContent())!.trim();
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  const pay = b.payments.find((p) => p.provider === "upi")!;
  expect(b.status).toBe("pending_payment");
  expect(pay.status).toBe("created");
  expect(pay.amount).toBeGreaterThan(0);
  // exact amount, large, with a copy button
  const rupees = (pay.amount / 100).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  await expect(page.getByTestId("upi-amount")).toContainText(rupees);
  await expect(page.getByTestId("upi-copy-amount")).toBeVisible();
  await expect(page.getByTestId("upi-copy")).toBeVisible();
  // the link the QR carries, the generic button, and one button per app, all with the same payee, amount and booking id
  const generic = (await page.getByTestId("upi-open").getAttribute("href"))!;
  const q = new URLSearchParams(generic.replace("upi://pay?", ""));
  expect(generic.startsWith("upi://pay?")).toBe(true);
  expect(q.get("pa")).toBe("thirdspace.test@okaxis");
  expect(q.get("am")).toBe((pay.amount / 100).toFixed(2));
  expect(q.get("cu")).toBe("INR");
  expect(q.get("tn")).toBe(id);
  // tapping the QR opens the same payment as the button
  expect(await page.getByTestId("upi-qr-link").getAttribute("href")).toBe(generic);
  const query = generic.replace("upi://pay?", "");
  expect(await page.getByTestId("upi-open-gpay").getAttribute("href")).toBe(`tez://upi/pay?${query}`);
  expect(await page.getByTestId("upi-open-phonepe").getAttribute("href")).toBe(`phonepe://pay?${query}`);
  expect(await page.getByTestId("upi-open-paytm").getAttribute("href")).toBe(`paytmmp://pay?${query}`);
  // live countdown on the payment window (about 20 minutes), and the rule stated before it runs out
  await expect(page.getByTestId("upi-time-left")).toHaveText(/^(19|20):\d\d$/);
  const t1 = await page.getByTestId("upi-time-left").textContent();
  await expect.poll(async () => page.getByTestId("upi-time-left").textContent(), { timeout: 5000 }).not.toBe(t1);
  await expect(page.getByTestId("upi-expiry-rule")).toContainText("slot is released");
  const hold = await db.hold.findUniqueOrThrow({ where: { id: b.holdId! } });
  const minutes = (hold.expiresAt.getTime() - Date.now()) / 60_000;
  expect(minutes).toBeGreaterThan(15);
  expect(minutes).toBeLessThan(25);
  await page.getByTestId("upi-paid").click();
  await expect(page.getByTestId("upi-hints")).toContainText("Google Pay");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the guest can choose cash at the venue instead of UPI: booking confirmed at once, no UPI screen, the full amount due at the venue", async ({ page }) => {
  // Owner, 12 Dec 2026: the only two ways to pay are UPI and cash.
  await toPay(page, 34, phone(12));
  const plan = page.getByTestId("pay-plan");
  await expect(plan).toContainText("How do you want to pay?");
  await expect(page.getByTestId("pay-advance")).toBeChecked();
  await expect(plan).toContainText("UPI: pay 50% now, rest at the venue");
  await expect(plan).toContainText("UPI: pay the full amount now");
  await expect(plan).toContainText("Cash at the venue: pay the full amount on the day");
  await page.getByTestId("pay-venue").check();
  await expect(page.getByTestId("pay-upi-only")).toHaveCount(0);
  await expect(page.getByTestId("venue-note")).toBeVisible();
  await expect(page.getByTestId("pay-at-venue")).toBeVisible();
  const total = (await page.getByTestId("quote-total").textContent())!.trim();
  await expect(page.getByTestId("pay-button")).toContainText(`pay ${total} at venue`);
  // switching back to UPI brings the UPI notice and the UPI button back
  await page.getByTestId("pay-advance").check();
  await expect(page.getByTestId("pay-upi-only")).toBeVisible();
  await expect(page.getByTestId("pay-button")).toContainText("Continue to UPI payment");
  await page.getByTestId("pay-venue").check();
  await page.getByTestId("pay-button").click();
  await expect(page).toHaveURL(/\/book\/confirmation\/TS-/);
  await expect(page.getByTestId("upi-pay")).toHaveCount(0);
  const id = (await page.getByTestId("booking-id").textContent())!.trim();
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(b.status).toBe("confirmed");
  expect(b.payments.some((p) => p.provider === "upi")).toBe(false);
  const venue = b.payments.find((p) => p.provider === "venue")!;
  expect(venue.status).toBe("pending");
  expect(venue.amount).toBe(b.total);
});

test("the transaction ID is validated as you type, recorded once, and the page says pending confirmation, never paid or confirmed", async ({ page }) => {
  const { id, payment } = await bookToUpiScreen(page, 12, phone(2));
  await openProof(page);
  const submit = page.getByTestId("upi-submit");
  await expect(submit).toBeDisabled(); // nothing typed yet
  await page.getByTestId("upi-utr").fill("12345");
  await expect(page.getByTestId("upi-utr-invalid")).toHaveCount(0); // still typing: "too short" is only flagged once the guest leaves the field
  await page.getByTestId("upi-utr").blur();
  await expect(page.getByTestId("upi-utr-invalid")).toContainText("does not look like");
  await expect(submit).toBeDisabled();
  await page.getByTestId("upi-utr").fill("ab!@#$%^&*()"); // wrong characters are flagged immediately
  await expect(page.getByTestId("upi-utr-invalid")).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByTestId("upi-utr").fill(`${utr(1).slice(0, 4)} ${utr(1).slice(4, 8)} ${utr(1).slice(8)}`);
  await expect(page.getByTestId("upi-utr-invalid")).toHaveCount(0);
  await expect(submit).toBeEnabled();
  await submit.click();
  // a thank-you popup with a happy face, the booking, and an honest line about the message to the guest's number
  const thanks = page.getByTestId("upi-thanks");
  await expect(thanks).toBeVisible();
  await expect(page.getByTestId("upi-thanks-emoji")).toHaveText("😊");
  await expect(thanks).toContainText("Thank you, Test!");
  await expect(page.getByTestId("upi-thanks-text")).toContainText(id);
  await expect(page.getByTestId("upi-thanks-text")).not.toContainText(/confirmed|successful/i);
  // no WhatsApp provider on the test server: the popup must say our team sends it, not that it was sent
  await expect(page.getByTestId("upi-thanks-message")).toContainText("Our team will send a WhatsApp message");
  await expect(page.getByTestId("upi-thanks-message")).toContainText(phone(2));
  await expect.poll(async () => db.notification.count({ where: { bookingId: id, kind: "payment_submitted", channel: "whatsapp" } })).toBe(1);
  const msg = await db.notification.findFirstOrThrow({ where: { bookingId: id, kind: "payment_submitted", channel: "whatsapp" } });
  expect(msg.body).toContain(utr(1));
  expect(msg.body).not.toMatch(/is confirmed|booking confirmed|payment successful/i);
  await page.getByTestId("upi-thanks-close").click();
  await expect(thanks).toHaveCount(0);
  const pending = page.getByTestId("upi-pending");
  await expect(pending).toBeVisible();
  await expect(pending).toContainText("Payment submitted, pending confirmation");
  await expect(pending).toContainText("Your booking is not confirmed yet");
  await expect(page.getByTestId("upi-pending-text")).toContainText("within 12 hours"); // booking.upiVerifyHours, not hardcoded
  // no provider is connected on the test server, so the page must not promise a WhatsApp and an email
  await expect(page.getByTestId("upi-pending-text")).not.toContainText("WhatsApp and an email");
  await expect(page.getByText(/payment successful|booking confirmed|you're booked/i)).toHaveCount(0);
  await expect(page.getByTestId("upi-utr-shown")).toHaveText(utr(1));
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(b.payments.find((p) => p.id === payment.id)).toMatchObject({ status: "pending", paymentId: `upi:${utr(1)}` });
  expect(b.status).toBe("pending_payment"); // only staff can confirm
  const hold = await db.hold.findUniqueOrThrow({ where: { id: b.holdId! } });
  const hours = (hold.expiresAt.getTime() - Date.now()) / 3600_000;
  expect(hours).toBeGreaterThan(11);
  expect(hours).toBeLessThan(13);
  // a mistake can be corrected before staff check
  await page.getByRole("button", { name: /Send it again/ }).click();
  await submitUtr(page, utr(2));
  await expect(page.getByTestId("upi-utr-shown")).toHaveText(utr(2));
});

test("a transaction ID cannot be used for two bookings", async ({ page }) => {
  const { payment } = await bookToUpiScreen(page, 14, phone(3));
  await submitUtr(page, utr(3));
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  const second = await bookToUpiScreen(page, 16, phone(4));
  await submitUtr(page, utr(3));
  await expect(page.getByTestId("upi-error")).toContainText("already used");
  expect((await db.payment.findUniqueOrThrow({ where: { id: second.payment.id } })).status).toBe("created");
  expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).paymentId).toBe(`upi:${utr(3)}`);
  expect(await db.auditLog.count({ where: { entityId: second.id, action: "payment.upi_utr_reused" } })).toBe(1);
});

test("one person cannot park a second slot while a payment of theirs is waiting for staff: refused with a plain message and audited", async ({ page }) => {
  const same = phone(5);
  const first = await bookToUpiScreen(page, 18, same);
  await submitUtr(page, utr(4));
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  await toPay(page, 20, same);
  await page.getByTestId("pay-button").click();
  await expect(page.getByTestId("flow-error")).toContainText("already have a payment waiting to be checked");
  await expect(page).toHaveURL(/\/book/);
  expect(await db.auditLog.count({ where: { action: "payment.upi_hold_refused", details: { path: ["stage"], equals: "hold" } }, take: 1 })).toBeGreaterThanOrEqual(1);
  // the first booking is untouched
  expect((await db.booking.findUniqueOrThrow({ where: { id: first.id } })).status).toBe("pending_payment");
});

test("staff see the queue with amount, UTR, time left, most urgent first (red under 2 hours); one tap confirms it and the amount is recorded once", async ({ page, browser }) => {
  const a = await bookToUpiScreen(page, 22, phone(6));
  await submitUtr(page, utr(5));
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  const b2 = await bookToUpiScreen(page, 24, phone(7));
  await submitUtr(page, utr(6));
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  // make the second one the more urgent: its hold ends in 90 minutes
  await db.hold.update({ where: { id: b2.booking.holdId! }, data: { expiresAt: new Date(Date.now() + 90 * 60_000) } });

  const staff = await browser.newPage({ baseURL: "http://localhost:3104" });
  await adminLogin(staff);
  await staff.goto("/admin");
  await expect(staff.getByTestId("upi-queue-notice")).toBeVisible();
  await staff.goto("/admin/payments");
  await expect(staff.getByTestId("upi-queue")).toContainText("To verify");
  const rows = staff.getByTestId("upi-row");
  const ids = await rows.evaluateAll((els) => els.map((e) => e.textContent ?? ""));
  expect(ids.findIndex((t) => t.includes(b2.id))).toBeLessThan(ids.findIndex((t) => t.includes(a.id)));
  const urgent = rows.filter({ hasText: b2.id });
  await expect(urgent).toContainText(utr(6));
  await expect(urgent.getByTestId("upi-row-amount")).toContainText("₹");
  await expect(urgent.getByTestId("time-left")).toHaveAttribute("data-urgent", "yes");
  await expect(rows.filter({ hasText: a.id }).getByTestId("time-left")).toHaveAttribute("data-urgent", "no");
  await expect(urgent).toContainText("Submitted");

  const row = rows.filter({ hasText: a.id });
  await row.getByRole("button", { name: "Money received" }).click();
  await expect(row).toHaveCount(0); // leaves the list once confirmed
  const b = await db.booking.findUniqueOrThrow({ where: { id: a.id }, include: { payments: true } });
  expect(b.status).toBe("confirmed");
  expect(b.advancePaid).toBe(a.payment.amount);
  expect(b.payments.find((p) => p.id === a.payment.id)?.status).toBe("captured");
  expect(await db.hold.count({ where: { id: b.holdId ?? "none" } })).toBe(0);
  // audited with the staff member's name; both guest messages queued
  expect((await db.auditLog.findFirstOrThrow({ where: { entityId: a.id, action: "payment.upi_verified" } })).actor).toBe("Asha (test)");
  const kinds = (await db.notification.findMany({ where: { bookingId: a.id } })).map((n) => n.kind);
  expect(kinds).toContain("booking_confirmed");
  expect(kinds).toContain("payment_received");
  await staff.close();

  await page.goto(`/book/confirmation/${a.id}?t=${a.token}`);
  await expect(page.getByTestId("ticket")).toBeVisible();
  await expect(page.getByTestId("upi-pay")).toHaveCount(0);
});

test("staff hear about a submitted payment the moment it lands, and a guest left on the pending screen sees it confirmed without reloading", async ({ page, browser }) => {
  const { id, token } = await bookToUpiScreen(page, 36, phone(13));
  await submitUtr(page, utr(13));
  await expect(page.getByTestId("upi-pending")).toBeVisible();

  // Staff are alerted the instant the transaction ID is submitted, not only hours later from the daily job.
  const alert = await db.notification.findFirstOrThrow({ where: { bookingId: id, kind: "staff_upi_submitted" } });
  expect(alert.channel).toBe("email");
  expect(alert.body).toContain(id);
  expect(alert.body).toContain(utr(13));

  // The guest's own tab stays open on the pending screen (no reload) while staff, in a separate session, confirm it.
  const staff = await browser.newPage({ baseURL: "http://localhost:3104" });
  await adminLogin(staff);
  await staff.goto("/admin/payments");
  await staff.getByTestId("upi-row").filter({ hasText: id }).getByRole("button", { name: "Money received" }).click();
  await expect.poll(async () => (await db.booking.findUniqueOrThrow({ where: { id } })).status).toBe("confirmed");
  await staff.close();

  await expect(page.getByTestId("upi-confirmed")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("upi-confirmed-text")).toContainText(id);
  await page.getByTestId("upi-confirmed-close").click();
  await expect(page.getByTestId("ticket")).toBeVisible();
  expect(token).toBeTruthy();
});

test("Not received frees the slot, tells the guest how to reach us, and a later proof for it is refused", async ({ page, browser, request }) => {
  const { id, token, booking } = await bookToUpiScreen(page, 26, phone(8));
  await submitUtr(page, utr(7));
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
  const msg = await db.notification.findFirstOrThrow({ where: { bookingId: id, kind: "upi_not_received", channel: "whatsapp" } });
  expect(msg.body).toMatch(/WhatsApp|call/);
  expect((await db.auditLog.findFirstOrThrow({ where: { entityId: id, action: "payment.upi_rejected" } })).actor).toBe("Asha (test)");
  await staff.close();
  const late = await request.post("/api/checkout/upi-proof", { data: { bookingId: id, token, utr: utr(8) } });
  expect(late.status()).toBe(409);
  expect((await late.json()).error).toBe("NOT_WAITING_FOR_PAYMENT");
});

test("no path confirms without a human: the confirm endpoint, the scheduled job and the proof endpoint all leave a submitted payment pending", async ({ page, request }) => {
  const { id, token, payment } = await bookToUpiScreen(page, 28, phone(9));
  await submitUtr(page, utr(9));
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  for (const body of [{ orderId: payment.orderId }, { orderId: payment.orderId, paymentId: "pay_forged", signature: "forged" }]) {
    expect((await request.post("/api/checkout/confirm", { data: body })).status()).toBe(402);
  }
  expect((await request.get("/api/cron/run", CRON)).status()).toBe(200);
  expect((await request.post("/api/webhooks/razorpay", { data: { event: "payment.captured" }, headers: { "x-razorpay-signature": "forged" } })).status()).toBeGreaterThanOrEqual(400);
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(b.status).toBe("pending_payment");
  expect(b.advancePaid).toBe(0);
  expect(b.payments.find((p) => p.id === payment.id)?.status).toBe("pending");
  expect(token).toBeTruthy();
});

test("the scheduled job releases a payment nobody verified in time, and queues messages for the guest and for staff", async ({ page, request }) => {
  const { id, booking } = await bookToUpiScreen(page, 30, phone(10));
  await submitUtr(page, utr(10));
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  await db.hold.update({ where: { id: booking.holdId! }, data: { expiresAt: new Date(Date.now() - 60_000) } }); // the verify window has passed
  const r = await request.get("/api/cron/run", CRON);
  expect(r.status()).toBe(200);
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(b.status).toBe("cancelled");
  expect(b.cancelReason).toMatch(/not verified within 12 hours/);
  const p = b.payments.find((x) => x.provider === "upi")!;
  expect(p.status).toBe("failed");
  expect(p.note).toMatch(/Not verified within 12 hours/);
  expect(await db.hold.count({ where: { id: booking.holdId ?? "none" } })).toBe(0);
  const guest = await db.notification.count({ where: { bookingId: id, kind: "upi_expired" } });
  const staff = await db.notification.count({ where: { bookingId: id, kind: "staff_upi_released" } });
  expect(guest).toBe(2); // WhatsApp and email rows
  expect(staff).toBe(1);
});

test("cancelling a UPI booking creates a manual refund record instead of failing; staff pay it by hand and record their own transaction ID", async ({ page, browser }) => {
  const { id, token, payment } = await bookToUpiScreen(page, 32, phone(11));
  await submitUtr(page, utr(11));
  await expect(page.getByTestId("upi-pending")).toBeVisible();
  const staff = await browser.newPage({ baseURL: "http://localhost:3104" });
  await adminLogin(staff);
  await staff.goto("/admin/payments");
  await staff.getByTestId("upi-row").filter({ hasText: id }).getByRole("button", { name: "Money received" }).click();
  await expect.poll(async () => (await db.booking.findUniqueOrThrow({ where: { id } })).status).toBe("confirmed");

  // the guest cancels from My booking (well before the 3-day mark, so a refund is due)
  await page.goto(`/my-booking/${id}?t=${token}`);
  const cancel = page.getByTestId("guest-cancel");
  await cancel.getByRole("checkbox").check();
  await cancel.getByRole("button").click();
  await expect(page.getByTestId("cancel-done")).toBeVisible();
  await expect(page.getByTestId("cancel-done")).toContainText("by hand");
  await expect(page.getByTestId("cancel-done")).toContainText("3 days");
  const b = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(b.status).toBe("refund_pending");
  const refund = b.payments.find((p) => p.kind === "refund")!;
  expect(refund.status).toBe("manual_pending");
  expect(refund.amount).toBe(b.refundAmount);
  expect(refund.amount).toBe(Math.round(payment.amount * 0.9));

  await staff.goto("/admin/payments");
  const row = staff.getByTestId("refund-row").filter({ hasText: id });
  await expect(row.getByTestId("refund-amount")).toContainText("₹");
  await expect(row.getByTestId("refund-contact")).toContainText("guest@thirdspace.in");
  await row.getByTestId("refund-utr").fill("12");
  await row.getByRole("button", { name: "Mark refund paid" }).click();
  await expect(row.getByRole("alert")).toBeVisible(); // a made-up short reference is refused
  await row.getByTestId("refund-utr").fill(`R${utr(12)}`);
  await row.getByRole("button", { name: "Mark refund paid" }).click();
  await expect(row).toHaveCount(0);
  const done = await db.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  expect(done.status).toBe("refunded");
  expect(done.payments.find((p) => p.kind === "refund")).toMatchObject({ status: "refunded", refundId: `manual:R${utr(12)}` });
  expect((await db.auditLog.findFirstOrThrow({ where: { entityId: id, action: "refund.recorded" } })).actor).toBe("Asha (test)");
  await staff.close();
});

test("/admin shows the UPI go-live row green with the masked UPI ID, and no venue-mode banner; reports show the daily UPI figures", async ({ browser }) => {
  const staff = await browser.newPage({ baseURL: "http://localhost:3104" });
  await adminLogin(staff);
  await staff.goto("/admin");
  const row = staff.getByTestId("check-upi");
  await expect(row).toHaveAttribute("data-ok", "yes");
  await expect(row).toContainText("UPI configured");
  await expect(row).toContainText("th***@okaxis");
  await expect(row).not.toContainText("thirdspace.test@okaxis");
  await expect(staff.getByTestId("check-razorpay-webhook")).toContainText("Not required in UPI mode");
  await expect(staff.getByTestId("venue-mode-banner")).toHaveCount(0);
  await staff.goto("/admin/reports");
  await expect(staff.getByTestId("upi-daily")).toContainText("Submitted");
  await expect(staff.getByTestId("upi-daily-row").first()).toBeVisible();
  await staff.close();
});

test("the proof endpoint needs the booking's own token, and is not available when UPI mode is off", async ({ request }) => {
  const bad = await request.post("/api/checkout/upi-proof", { data: { bookingId: "TS-NOPE00", token: "wrong-token-123", utr: "912345678901" } });
  expect(bad.status()).toBe(404);
  const off = await request.post("http://localhost:3102/api/checkout/upi-proof", { data: { bookingId: "TS-NOPE00", token: "wrong-token-123", utr: "912345678901" } });
  expect(off.status()).toBe(404);
});
