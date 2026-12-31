import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { GatewayPayment, PaymentService } from "@/server/slots/types";
import { contact } from "@/config/site";
import { isValidVpa } from "@/lib/upi";

/** A plain `fetch` with no signal can hang indefinitely on a stalled gateway; every call here bounds it. */
const GATEWAY_TIMEOUT_MS = 8000;

/**
 * Payment adapters. With RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET set, real
 * Razorpay orders are created and the checkout signature is verified.
 * Without them, the mock confirms every order it created (no money moves).
 */
const mockOrders = ((globalThis as unknown as { __tsMockOrders?: Set<string> }).__tsMockOrders ??= new Set<string>());

const mock: PaymentService = {
  provider: "mock",
  async createOrder(amount) {
    const orderId = "order_mock_" + randomBytes(6).toString("hex");
    mockOrders.add(orderId);
    return { orderId, amount, provider: "mock" };
  },
  async verify({ orderId }) {
    return { ok: mockOrders.delete(orderId), paymentId: "pay_mock_" + randomBytes(4).toString("hex") };
  },
  // Mock mode (development and tests only): no money moves, so a refund is "processed" immediately.
  async refund({ receipt }) {
    return { refundId: "rfnd_mock_" + receipt.replace(/[^a-z0-9]/gi, "").slice(0, 24), status: "processed" };
  },
  async listOrderPayments() {
    return [];
  },
};

/**
 * UPI mode (no gateway): the guest pays the venue's UPI ID by QR or app and enters the transaction ID; staff confirm that the money
 * arrived. Nothing here can confirm a payment by itself, so `verify` never says yes.
 */
const upi: PaymentService = {
  provider: "upi",
  async createOrder(amount, receipt) {
    return { orderId: "upi_" + receipt.replace(/[^a-z0-9]/gi, "").slice(0, 30), amount, provider: "upi" };
  },
  async verify() {
    return { ok: false };
  },
  async refund() {
    throw new Error("UPI_REFUNDS_ARE_MANUAL");
  },
  async listOrderPayments() {
    return [];
  },
};

/**
 * Razorpay's API address. Tests may point it at a local stand-in (RAZORPAY_API_BASE=http://localhost:PORT); any other value, and any value
 * on a Vercel production deployment, is ignored, so real money can never be sent to a look-alike host.
 */
export function razorpayApiBase() {
  const override = (process.env.RAZORPAY_API_BASE ?? "").trim();
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(override) && process.env.VERCEL_ENV !== "production" ? override : "https://api.razorpay.com";
}

function razorpay(keyId: string, secret: string): PaymentService {
  const API = razorpayApiBase();
  const auth = "Basic " + Buffer.from(`${keyId}:${secret}`).toString("base64");
  return {
    provider: "razorpay",
    async createOrder(amount, receipt) {
      const r = await fetch(`${API}/v1/orders`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: auth },
        body: JSON.stringify({ amount, currency: "INR", receipt }),
        signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
      });
      if (!r.ok) throw new Error(`RAZORPAY_ORDER_FAILED_${r.status}`);
      const j = (await r.json()) as { id: string };
      return { orderId: j.id, amount, provider: "razorpay", keyId };
    },
    async refund({ paymentId, amount, receipt }) {
      const r = await fetch(`${API}/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: auth,
          "X-Refund-Idempotency": receipt, // same receipt => Razorpay returns the same refund, never a second one
        },
        body: JSON.stringify({ amount, speed: "normal", receipt }),
        signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
      });
      if (!r.ok) throw new Error(`RAZORPAY_REFUND_FAILED_${r.status}`);
      const j = (await r.json()) as { id: string; status: string };
      return { refundId: j.id, status: j.status === "processed" ? "processed" : j.status === "failed" ? "failed" : "pending" };
    },
    async listOrderPayments(orderId) {
      const r = await fetch(`${API}/v1/orders/${encodeURIComponent(orderId)}/payments`, {
        headers: { authorization: auth },
        signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
      });
      if (!r.ok) throw new Error(`RAZORPAY_LIST_FAILED_${r.status}`);
      const j = (await r.json()) as { items?: { id: string; status: string; amount: number; currency: string }[] };
      return (j.items ?? []).map((p) => ({ id: p.id, status: p.status as GatewayPayment["status"], amount: p.amount, currency: p.currency }));
    },
    async settle(paymentId, expectedAmount) {
      const get = await fetch(`${API}/v1/payments/${encodeURIComponent(paymentId)}`, { headers: { authorization: auth }, signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS) });
      if (!get.ok) throw new Error(`RAZORPAY_PAYMENT_FAILED_${get.status}`);
      const p = (await get.json()) as { status: string; amount: number; currency: string };
      // Never capture money that is not exactly what we ordered.
      if (p.amount !== expectedAmount || p.currency !== "INR") return { ok: false, status: p.status as GatewayPayment["status"], amount: p.amount, currency: p.currency };
      if (p.status === "authorized") {
        const cap = await fetch(`${API}/v1/payments/${encodeURIComponent(paymentId)}/capture`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: auth },
          body: JSON.stringify({ amount: p.amount, currency: p.currency }),
          signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
        });
        if (!cap.ok) throw new Error(`RAZORPAY_CAPTURE_FAILED_${cap.status}`);
        const c = (await cap.json()) as { status: string };
        return { ok: c.status === "captured", status: c.status as GatewayPayment["status"], amount: p.amount, currency: p.currency };
      }
      return { ok: p.status === "captured", status: p.status as GatewayPayment["status"], amount: p.amount, currency: p.currency };
    },
    async verify({ orderId, paymentId, signature }) {
      if (!paymentId || !signature) return { ok: false };
      const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
      const a = Buffer.from(expected);
      const b = Buffer.from(signature);
      return { ok: a.length === b.length && timingSafeEqual(a, b), paymentId };
    },
  };
}

/**
 * "razorpay" when keys are set. Otherwise PAYMENTS_MODE decides: "mock"
 * (tests, local) or "venue" (live site without keys: no online payment, the
 * whole amount is paid at the venue). Production defaults to "venue" so a live
 * site never pretends to take money.
 */
export function paymentMode(): "razorpay" | "mock" | "venue" | "upi" {
  const id = (process.env.RAZORPAY_KEY_ID ?? "").trim();
  const secret = (process.env.RAZORPAY_KEY_SECRET ?? "").trim();
  if (id && secret) return "razorpay";
  const m = (process.env.PAYMENTS_MODE ?? "").trim();
  // UPI mode needs a valid UPI ID; without one the site stays in pay-at-venue mode rather than show a payment that cannot work.
  if (m === "upi") return isValidVpa(contact.upiId) ? "upi" : "venue";
  if (m === "mock" || m === "venue") return m;
  return process.env.NODE_ENV === "production" ? "venue" : "mock";
}

export function onlinePaymentsEnabled() {
  return paymentMode() !== "venue";
}

export function paymentService(): PaymentService {
  const id = (process.env.RAZORPAY_KEY_ID ?? "").trim();
  const secret = (process.env.RAZORPAY_KEY_SECRET ?? "").trim();
  const mode = paymentMode();
  return mode === "razorpay" ? razorpay(id, secret) : mode === "upi" ? upi : mock;
}
