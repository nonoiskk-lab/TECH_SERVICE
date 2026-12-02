import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { startRazorpayStub, STUB_KEY_ID, STUB_KEY_SECRET } from "./stubs/razorpay-stub.mjs";

type Stub = { state: { calls: { method: string; path: string; auth: string; idempotency?: string; body: Record<string, unknown> }[] }; url: string; close: () => Promise<void> };
let stub: Stub;

beforeAll(async () => {
  stub = (await startRazorpayStub(0)) as Stub;
  process.env.RAZORPAY_KEY_ID = STUB_KEY_ID;
  process.env.RAZORPAY_KEY_SECRET = STUB_KEY_SECRET;
  process.env.RAZORPAY_API_BASE = stub.url;
  delete process.env.VERCEL_ENV;
});
afterAll(async () => {
  await stub.close();
  delete process.env.RAZORPAY_API_BASE;
});
beforeEach(async () => {
  await fetch(`${stub.url}/__test/reset`);
});

async function svc() {
  const m = await import("@/server/payments");
  return m.paymentService();
}
const control = (path: string, body: object) => fetch(`${stub.url}${path}`, { method: "POST", body: JSON.stringify(body) }).then((r) => r.json());

describe("Razorpay adapter over real HTTP (against the local stand-in)", () => {
  it("creates an order with Basic auth, the amount in paise, INR and the receipt", async () => {
    const s = await svc();
    expect(s.provider).toBe("razorpay");
    const o = await s.createOrder(125050, "TS-RECEIPT-1");
    expect(o.orderId).toMatch(/^order_/);
    expect(o.amount).toBe(125050);
    expect(o.keyId).toBe(STUB_KEY_ID);
    const call = stub.state.calls.at(-1)!;
    expect(call).toMatchObject({ method: "POST", path: "/v1/orders", auth: "ok" });
    expect(call.body).toEqual({ amount: 125050, currency: "INR", receipt: "TS-RECEIPT-1" });
  });

  it("surfaces a gateway error as a thrown error, never as a fake order", async () => {
    const s = await svc();
    await expect(s.createOrder(50, "tiny")).rejects.toThrow(/RAZORPAY_ORDER_FAILED_400/); // below the minimum
  });

  it("verifies the checkout signature (HMAC of order|payment with the key secret) and rejects a wrong one", async () => {
    const { createHmac } = await import("node:crypto");
    const s = await svc();
    const sig = createHmac("sha256", STUB_KEY_SECRET).update("order_x|pay_y").digest("hex");
    expect((await s.verify({ orderId: "order_x", paymentId: "pay_y", signature: sig })).ok).toBe(true);
    expect((await s.verify({ orderId: "order_x", paymentId: "pay_y", signature: sig.replace(/.$/, "0") })).ok).toBe(false);
    expect((await s.verify({ orderId: "order_x", paymentId: "pay_z", signature: sig })).ok).toBe(false);
  });

  it("settle: a captured payment of the exact amount is accepted without any capture call", async () => {
    const s = await svc();
    const o = await s.createOrder(200000, "r1");
    const p = await control("/__test/payment", { orderId: o.orderId, status: "captured" });
    const r = await s.settle!(p.id, 200000);
    expect(r).toMatchObject({ ok: true, status: "captured", amount: 200000, currency: "INR" });
    expect(stub.state.calls.some((c) => c.path.endsWith("/capture"))).toBe(false);
  });

  it("settle: an authorised payment is captured for exactly its amount", async () => {
    const s = await svc();
    const o = await s.createOrder(200000, "r2");
    const p = await control("/__test/payment", { orderId: o.orderId, status: "authorized" });
    const r = await s.settle!(p.id, 200000);
    expect(r.ok).toBe(true);
    const cap = stub.state.calls.find((c) => c.path.endsWith("/capture"))!;
    expect(cap.body).toEqual({ amount: 200000, currency: "INR" });
  });

  it("settle: a wrong amount or currency is never captured", async () => {
    const s = await svc();
    const o = await s.createOrder(200000, "r3");
    const low = await control("/__test/payment", { orderId: o.orderId, status: "authorized", amount: 100 });
    expect((await s.settle!(low.id, 200000)).ok).toBe(false);
    const usd = await control("/__test/payment", { orderId: o.orderId, status: "authorized", currency: "USD" });
    expect((await s.settle!(usd.id, 200000)).ok).toBe(false);
    expect(stub.state.calls.some((c) => c.path.endsWith("/capture"))).toBe(false);
  });

  it("settle: a failed payment is not ok", async () => {
    const s = await svc();
    const o = await s.createOrder(200000, "r4");
    const p = await control("/__test/payment", { orderId: o.orderId, status: "failed" });
    expect((await s.settle!(p.id, 200000)).ok).toBe(false);
  });

  it("lists the payments of an order with paise amounts", async () => {
    const s = await svc();
    const o = await s.createOrder(300000, "r5");
    await control("/__test/payment", { orderId: o.orderId, status: "captured" });
    const list = await s.listOrderPayments(o.orderId);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ status: "captured", amount: 300000, currency: "INR" });
  });

  it("refund: exact paise, idempotency key sent, a repeat returns the same refund, never above the captured amount", async () => {
    const s = await svc();
    const o = await s.createOrder(300000, "r6");
    const p = await control("/__test/payment", { orderId: o.orderId, status: "captured" });
    const a = await s.refund({ paymentId: p.id, amount: 150000, receipt: "refund-TS-1" });
    const b = await s.refund({ paymentId: p.id, amount: 150000, receipt: "refund-TS-1" });
    expect(a.refundId).toBe(b.refundId);
    expect(a.status).toBe("processed");
    const call = stub.state.calls.filter((c) => c.path.endsWith("/refund"))[0];
    expect(call.idempotency).toBe("refund-TS-1");
    expect(call.body).toMatchObject({ amount: 150000, speed: "normal", receipt: "refund-TS-1" });
    await expect(s.refund({ paymentId: p.id, amount: 200000, receipt: "refund-TS-2" })).rejects.toThrow(/RAZORPAY_REFUND_FAILED_400/);
  });

  it("wrong keys are rejected by the gateway (401), never swallowed", async () => {
    const saved = process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_KEY_SECRET = "wrong";
    try {
      await expect((await svc()).createOrder(100000, "r7")).rejects.toThrow(/RAZORPAY_ORDER_FAILED_401/);
    } finally {
      process.env.RAZORPAY_KEY_SECRET = saved;
    }
  });

  it("the API address can only be overridden to localhost, and never on a Vercel production deployment", async () => {
    const { razorpayApiBase } = await import("@/server/payments");
    const keep = process.env.RAZORPAY_API_BASE;
    process.env.RAZORPAY_API_BASE = "http://evil.example.com";
    expect(razorpayApiBase()).toBe("https://api.razorpay.com");
    process.env.RAZORPAY_API_BASE = "https://localhost:1";
    expect(razorpayApiBase()).toBe("https://api.razorpay.com");
    process.env.RAZORPAY_API_BASE = keep;
    expect(razorpayApiBase()).toBe(stub.url.replace("localhost", "localhost"));
    process.env.VERCEL_ENV = "production";
    expect(razorpayApiBase()).toBe("https://api.razorpay.com");
    delete process.env.VERCEL_ENV;
  });
});
