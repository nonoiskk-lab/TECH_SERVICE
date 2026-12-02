import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { acceptTerms, chooseDate, fillDetailsAndVerify, firstAvailableSlot, setGuests } from "./helpers";

/**
 * The whole Razorpay path with real HTTP calls: the app runs in "razorpay" mode and talks to a local stand-in for the Razorpay API
 * (tests/stubs/razorpay-stub.mjs). Only Razorpay's checkout window (a script served by checkout.razorpay.com) is replaced by a tiny
 * fake that hands back a payment id and a correctly signed result, as the real one does.
 * This proves our side of the contract. It is NOT proof that Razorpay accepts it: that needs one run in Razorpay test mode.
 */
const STUB = "http://localhost:3199";
const KEY_SECRET = "stub-secret-for-tests";
const WEBHOOK_SECRET = "test-webhook-secret";
const BASE = "http://localhost:3103";
const db = new PrismaClient({ datasources: { db: { url: process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test" } } });
test.afterAll(async () => {
  await db.$disconnect();
});
test.describe.configure({ mode: "serial" });

type Mode = "captured" | "authorized" | "failed" | "short" | "dismiss";

const calls = async () => (await (await fetch(`${STUB}/__test/calls`)).json()) as { method: string; path: string; auth: string; body: Record<string, unknown> }[];
const makePayment = async (orderId: string, status: string, amount?: number) =>
  (await (await fetch(`${STUB}/__test/payment`, { method: "POST", body: JSON.stringify({ orderId, status, ...(amount ? { amount } : {}) }) })).json()) as { id: string };

/** Replaces Razorpay's checkout window with a fake that pays (or fails, or is closed) according to `mode`. */
async function arm(page: Page, mode: Mode) {
  await page.exposeFunction("__pay", async (orderId: string, amount: number) => {
    if (mode === "dismiss") return null;
    const p = await makePayment(orderId, mode === "short" ? "captured" : mode, mode === "short" ? amount - 100 : undefined);
    return { paymentId: p.id, signature: createHmac("sha256", KEY_SECRET).update(`${orderId}|${p.id}`).digest("hex") };
  });
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.Razorpay=function(o){this.open=async function(){var r=await window.__pay(o.order_id,o.amount);if(!r){o.modal.ondismiss();return;}o.handler({razorpay_payment_id:r.paymentId,razorpay_signature:r.signature});};};`,
    }),
  );
}

async function toPayButton(page: Page, offset: number) {
  await page.goto("/book?package=podcast");
  await chooseDate(page, offset);
  await (await firstAvailableSlot(page)).click();
  await expect(page.getByTestId("hold-banner")).toBeVisible();
  await setGuests(page, 2);
  await fillDetailsAndVerify(page);
  await acceptTerms(page, { recording: true });
}

const latest = async () => {
  const pay = await db.payment.findFirstOrThrow({ where: { provider: "razorpay", kind: { not: "refund" } }, orderBy: { createdAt: "desc" }, include: { booking: true } });
  return pay;
};

test("pays and is confirmed once: order in paise, signed result verified, payment read back, advance captured", async ({ page }) => {
  await arm(page, "captured");
  await toPayButton(page, 30);
  await expect(page.getByTestId("pay-trust")).toContainText("Razorpay"); // shown only when real keys are set
  await page.getByTestId("pay-button").click();
  await expect(page.getByTestId("booking-id")).toHaveText(/^TS-/);
  const pay = await latest();
  expect(pay.status).toBe("captured");
  expect(pay.booking.status).toBe("confirmed");
  expect(pay.amount).toBeGreaterThan(0);
  const c = await calls();
  const order = c.filter((x) => x.path === "/v1/orders").at(-1)!;
  expect(order).toMatchObject({ method: "POST", auth: "ok" });
  expect(order.body).toMatchObject({ amount: pay.amount, currency: "INR" });
  expect(c.some((x) => x.method === "GET" && x.path === `/v1/payments/${pay.paymentId}`)).toBe(true);
  expect(c.some((x) => x.path.endsWith("/capture"))).toBe(false); // already captured: nothing to capture
});

test("a payment that was only authorised is captured for exactly the ordered amount, then confirmed", async ({ page }) => {
  await arm(page, "authorized");
  await toPayButton(page, 32);
  await page.getByTestId("pay-button").click();
  await expect(page.getByTestId("booking-id")).toHaveText(/^TS-/);
  const pay = await latest();
  expect(pay.booking.status).toBe("confirmed");
  const cap = (await calls()).filter((x) => x.path === `/v1/payments/${pay.paymentId}/capture`);
  expect(cap).toHaveLength(1);
  expect(cap[0].body).toEqual({ amount: pay.amount, currency: "INR" });
});

test("closing the payment window keeps the hold and the booking unconfirmed, with a clear message", async ({ page }) => {
  await arm(page, "dismiss");
  await toPayButton(page, 34);
  await page.getByTestId("pay-button").click();
  await expect(page.getByText(/Payment was not completed/)).toBeVisible();
  await expect(page.getByTestId("hold-banner")).toBeVisible();
  const pay = await latest();
  expect(pay.booking.status).toBe("pending_payment");
  expect(pay.status).not.toBe("captured");
});

test("a payment for the wrong amount is never confirmed", async ({ page }) => {
  await arm(page, "short");
  await toPayButton(page, 36);
  await page.getByTestId("pay-button").click();
  await expect(page.getByText(/Something went wrong|Payment was not completed/)).toBeVisible();
  const pay = await latest();
  expect(pay.booking.status).toBe("pending_payment");
  expect(pay.status).not.toBe("captured");
  expect((await calls()).some((x) => x.path === `/v1/payments/${pay.paymentId ?? "none"}/capture`)).toBe(false);
});

test("a failed payment is never confirmed", async ({ page }) => {
  await arm(page, "failed");
  await toPayButton(page, 38);
  await page.getByTestId("pay-button").click();
  await expect(page.getByText(/Something went wrong|Payment was not completed/)).toBeVisible();
  const pay = await latest();
  expect(pay.booking.status).toBe("pending_payment");
});

test("webhook chain: payment.authorized makes the app capture, payment.captured then confirms the booking", async ({ page, request }) => {
  await arm(page, "dismiss"); // leaves a pending booking with an order
  await toPayButton(page, 40);
  await page.getByTestId("pay-button").click();
  await expect(page.getByText(/Payment was not completed/)).toBeVisible();
  const pay = await latest();
  expect(pay.booking.status).toBe("pending_payment");
  const p = await makePayment(pay.orderId!, "authorized", undefined);
  const send = async (event: string, id: string) => {
    const raw = JSON.stringify({ event, payload: { payment: { entity: { id: p.id, order_id: pay.orderId, amount: pay.amount, currency: "INR" } } } });
    const sig = createHmac("sha256", WEBHOOK_SECRET).update(raw).digest("hex");
    return request.post(`${BASE}/api/webhooks/razorpay`, { data: raw, headers: { "content-type": "application/json", "x-razorpay-signature": sig, "x-razorpay-event-id": id } });
  };
  const stamp = Date.now().toString(36);
  expect((await send("payment.authorized", `evt_auth_${stamp}`)).status()).toBe(200);
  expect((await calls()).filter((x) => x.path === `/v1/payments/${p.id}/capture`)).toHaveLength(1);
  expect((await send("payment.captured", `evt_cap_${stamp}`)).status()).toBe(200);
  const after = await db.booking.findUniqueOrThrow({ where: { id: pay.bookingId } });
  expect(after.status).toBe("confirmed");
  // a repeat of the same event does nothing
  expect((await send("payment.captured", `evt_cap_${stamp}`)).status()).toBe(200);
});
