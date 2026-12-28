import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test";
process.env.CRON_SECRET = "test-cron-secret";

// UPI behaves like the real service: it can create an order and can never verify one, and a refund is manual.
const upiSvc = {
  provider: "upi",
  async createOrder(amount: number, receipt: string) { return { orderId: "upi_" + receipt, amount, provider: "upi" }; },
  async verify() { return { ok: false }; },
  async listOrderPayments() { return []; },
  refund: vi.fn(async () => { throw new Error("UPI_REFUNDS_ARE_MANUAL"); }),
};
vi.mock("@/server/payments", () => ({ paymentService: () => upiSvc, onlinePaymentsEnabled: () => true, paymentMode: () => "upi" }));
const notifyBooking = vi.fn<(...a: unknown[]) => Promise<void>>(async () => {});
const notifyStaff = vi.fn<(...a: unknown[]) => Promise<void>>(async () => {});
vi.mock("@/server/notify", () => ({ notifyBooking: (...a: unknown[]) => notifyBooking(...a), notifyStaff: (...a: unknown[]) => notifyStaff(...a), deliver: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/server/admin/auth", async (orig) => ({
  ...(await orig<typeof import("@/server/admin/auth")>()),
  requireRole: async () => ({ name: "Asha", role: "owner" }),
  // requireStaff(perm) is requireRole(perm).name, but it's defined inside the real auth.ts module and calls
  // requireRole through its own closure, not through this mock's export object - so it must be overridden here
  // too, or every admin action that uses it (all of them, via the admin/manage.ts dedup) would hit the real
  // requireRole/currentSession/redirect path in tests instead of this mock.
  requireStaff: async () => "Asha",
}));

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const TAG = "vitest-upi";
const day = (n: number) => new Date(Date.UTC(2032, 2, n, 10, 0, 0));
let seq = 0;

type Opts = { amount?: number; utr?: string | null; holdMinutes?: number; phone?: string; ip?: string; updatedHoursAgo?: number };
/** A UPI booking: waiting for payment (utr null) or with a transaction ID submitted (status "pending"). */
async function upiBooking(o: Opts = {}) {
  const n = ++seq;
  const id = `${TAG}-${n}-${Date.now()}`;
  const amount = o.amount ?? 150000;
  const start = day(n);
  const hold = await prisma.hold.create({ data: { packageId: "podcast", resource: "studio", start, end: new Date(start.getTime() + 5400_000), expiresAt: new Date(Date.now() + (o.holdMinutes ?? 60) * 60_000) } });
  await prisma.booking.create({
    data: {
      id, accessToken: id, packageId: "podcast", packageName: "p", service: "podcast", mode: "create", resource: "studio", start, end: new Date(start.getTime() + 5400_000),
      guestName: TAG, guestPhone: o.phone ?? `7000${String(n).padStart(6, "0")}`, guestEmail: "t@example.com", guestCount: 1, locale: "en", total: amount * 2, subtotal: amount * 2, discount: 0, tax: 0,
      advancePaid: 0, balanceDue: amount * 2, status: "pending_payment", durationMinutes: 90, source: "test", specialRequests: "", holdId: hold.id, paymentProvider: "upi", utm: o.ip ? { _ip: o.ip } : undefined,
    },
  });
  const submitted = o.utr !== null && o.utr !== undefined;
  await prisma.payment.create({
    data: { bookingId: id, provider: "upi", kind: "advance", orderId: `upi_${id}`, amount, status: submitted ? "pending" : "created", paymentId: submitted ? `upi:${o.utr}` : null },
  });
  if (o.updatedHoursAgo) await prisma.$executeRaw`UPDATE "Payment" SET "updatedAt" = ${new Date(Date.now() - o.updatedHoursAgo * 3600_000)} WHERE "bookingId" = ${id}`;
  return { id, orderId: `upi_${id}`, amount, holdId: hold.id };
}
const booking = (id: string) => prisma.booking.findUniqueOrThrow({ where: { id } });
const payment = (id: string) => prisma.payment.findFirstOrThrow({ where: { bookingId: id, kind: { not: "refund" } } });
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

async function cleanup() {
  await prisma.notification.deleteMany({ where: { booking: { guestName: TAG } } });
  await prisma.payment.deleteMany({ where: { booking: { guestName: TAG } } });
  await prisma.auditLog.deleteMany({ where: { entityId: { startsWith: TAG } } });
  await prisma.booking.deleteMany({ where: { guestName: TAG } });
  await prisma.hold.deleteMany({ where: { packageId: "podcast", resource: "studio", start: { gte: day(1), lte: day(60) } } });
}
beforeAll(async () => { await cleanup(); });
afterAll(async () => { await cleanup(); await prisma.$disconnect(); });
beforeEach(() => { notifyBooking.mockClear(); notifyStaff.mockClear(); upiSvc.refund.mockClear(); delete process.env.THIRD_SPACE_UPI_MAX_UNVERIFIED; delete process.env.THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP; });

function walk(dir: string, out: string[] = []) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f)) out.push(p);
  }
  return out;
}

describe("no code path confirms a UPI booking without a staff member", () => {
  it("confirmPayment() is called from exactly the known places, and only the staff action can act on a UPI payment", () => {
    const callers = walk(path.resolve(__dirname, "../src"))
      .filter((f) => /\bconfirmPayment\(/.test(readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")))
      .map((f) => path.relative(path.resolve(__dirname, "../src"), f).replaceAll("\\", "/"))
      .sort();
    // engine = the definition. confirm route: needs a gateway signature (UPI verify is always false). webhook: needs Razorpay's signed event.
    // reconcile: skips every provider but Razorpay. manage.ts: the staff "Money received" action (requires a signed-in staff role).
    expect(callers).toEqual(["app/api/checkout/confirm/route.ts", "app/api/webhooks/razorpay/route.ts", "server/admin/manage.ts", "server/reconcile.ts", "server/slots/engine.ts"].sort());
    const manage = readFileSync(path.resolve(__dirname, "../src/server/admin/manage.ts"), "utf8");
    const fn = manage.slice(manage.indexOf("export async function confirmUpiPaymentAction"), manage.indexOf("export async function rejectUpiPaymentAction"));
    expect(fn).toContain('requireStaff("payments")');
    expect(fn).toContain("confirmPayment(");
  });

  it("the guest-facing endpoints cannot confirm: the confirm route refuses a UPI order, and the proof route leaves the booking pending", async () => {
    const b = await upiBooking({ utr: "412345678901" });
    const { POST } = await import("@/app/api/checkout/confirm/route");
    for (const body of [{ orderId: b.orderId }, { orderId: b.orderId, paymentId: "pay_x", signature: "sig" }, { orderId: b.orderId, paymentId: `upi:412345678901` }]) {
      const r = await POST(new Request("http://x/api/checkout/confirm", { method: "POST", body: JSON.stringify(body) }));
      expect(r.status).toBe(402);
    }
    expect((await booking(b.id)).status).toBe("pending_payment");
    expect((await payment(b.id)).status).toBe("pending");
  });

  it("neither the scheduled job nor reconciliation confirms it while the hold is live", async () => {
    const b = await upiBooking({ utr: "512345678901", holdMinutes: 600 });
    const { GET } = await import("@/app/api/cron/run/route");
    const r = await GET(new Request("http://x/api/cron/run", { headers: { authorization: "Bearer test-cron-secret" } }));
    expect(r.status).toBe(200);
    const { reconcilePayments } = await import("@/server/reconcile");
    expect((await reconcilePayments({ now: new Date(Date.now() + 3600_000 * 30) })).confirmed).toBe(0);
    expect((await booking(b.id)).status).toBe("pending_payment");
    expect((await payment(b.id)).status).toBe("pending");
    expect((await booking(b.id)).advancePaid).toBe(0);
  });

  it("the staff tick confirms through confirmPayment: advance recorded once, hold deleted, booking_confirmed and payment_received sent, audited with the staff name", async () => {
    const b = await upiBooking({ utr: "612345678901" });
    const { confirmUpiPaymentAction } = await import("@/server/admin/manage");
    const r1 = await confirmUpiPaymentAction(undefined, form({ bookingId: b.id }));
    expect(r1?.ok).toBeTruthy();
    const row = await booking(b.id);
    expect(row.status).toBe("confirmed");
    expect(row.advancePaid).toBe(b.amount);
    expect(row.holdId).toBeNull();
    expect(await prisma.hold.findUnique({ where: { id: b.holdId } })).toBeNull();
    expect((await payment(b.id)).status).toBe("captured");
    const kinds = notifyBooking.mock.calls.map((c) => c[1]);
    expect(kinds).toEqual(["booking_confirmed", "payment_received"]);
    const log = await prisma.auditLog.findMany({ where: { entityId: b.id, action: "payment.upi_verified" } });
    expect(log).toHaveLength(1);
    expect(log[0].actor).toBe("Asha");
    // A second tick (double click) changes nothing and sends nothing more.
    notifyBooking.mockClear();
    const r2 = await confirmUpiPaymentAction(undefined, form({ bookingId: b.id }));
    expect(r2?.error).toBeTruthy();
    expect((await booking(b.id)).advancePaid).toBe(b.amount);
    expect(notifyBooking).not.toHaveBeenCalled();
  });

  it("a booking whose guest has not sent a transaction ID cannot be ticked as received", async () => {
    const b = await upiBooking({ utr: null });
    const { confirmUpiPaymentAction } = await import("@/server/admin/manage");
    expect((await confirmUpiPaymentAction(undefined, form({ bookingId: b.id })))?.error).toBeTruthy();
    expect((await booking(b.id)).status).toBe("pending_payment");
  });
});

describe("not received", () => {
  it("frees the slot, fails the payment with the reason, tells the guest, and audits the staff name", async () => {
    const b = await upiBooking({ utr: "712345678901" });
    const { rejectUpiPaymentAction } = await import("@/server/admin/manage");
    expect((await rejectUpiPaymentAction(undefined, form({ bookingId: b.id })))?.ok).toBeTruthy();
    const row = await booking(b.id);
    expect(row.status).toBe("cancelled");
    expect(row.cancelReason).toBe("UPI payment not received");
    expect(await prisma.hold.findUnique({ where: { id: b.holdId } })).toBeNull();
    const p = await payment(b.id);
    expect(p.status).toBe("failed");
    expect(p.note).toContain("Asha");
    expect(notifyBooking).toHaveBeenCalledWith(b.id, "upi_not_received", expect.objectContaining({ utr: "712345678901", amount: b.amount }));
    expect((await prisma.auditLog.findFirstOrThrow({ where: { entityId: b.id, action: "payment.upi_rejected" } })).actor).toBe("Asha");
  });

  it("a tick and a release racing each other cannot both win, and never silently resurrect or lose money", async () => {
    const { confirmPayment } = await import("@/server/slots");
    const { releaseUpiBooking } = await import("@/server/upi-release");
    for (let i = 0; i < 6; i++) {
      const b = await upiBooking({ utr: `8123456789${String(i).padStart(2, "0")}` });
      await Promise.all([
        confirmPayment(b.orderId, `upi:8123456789${String(i).padStart(2, "0")}`, "staff:Asha", { amount: b.amount, currency: "INR" }),
        releaseUpiBooking(b.id, { actor: "Ravi", paymentNote: "x", cancelReason: "x", auditAction: "payment.upi_rejected" }),
      ]);
      const row = await booking(b.id);
      const p = await payment(b.id);
      // Three outcomes are all safe, depending only on which side wins the row lock: the tick wins outright
      // (confirmed/captured), the release wins outright (cancelled/failed, no money recorded), or the release
      // commits first and the tick's confirmPayment call then finds the booking already cancelled - it must
      // still record the money (never lose it) without resurrecting the booking to confirmed, so it lands in
      // refund_pending for a manual refund instead.
      expect(
        (row.status === "confirmed" && p.status === "captured" && row.advancePaid === b.amount) ||
          (row.status === "cancelled" && p.status === "failed" && row.advancePaid === 0) ||
          (row.status === "refund_pending" && p.status === "captured" && row.advancePaid === b.amount),
        `${row.status}/${p.status}/${row.advancePaid}`,
      ).toBe(true);
    }
  });
});

describe("scheduled job: UPI verification window", () => {
  const run = async () => {
    const { GET } = await import("@/app/api/cron/run/route");
    return (await (await GET(new Request("http://x/api/cron/run", { headers: { authorization: "Bearer test-cron-secret" } }))).json()) as Record<string, number>;
  };

  it("releases the slot once the verify window has passed with nobody deciding, and tells the guest and the staff", async () => {
    const b = await upiBooking({ utr: "912345678901", holdMinutes: -5 });
    const rep = await run();
    expect(rep.upiReleased).toBeGreaterThanOrEqual(1);
    const row = await booking(b.id);
    expect(row.status).toBe("cancelled");
    expect(row.cancelReason).toMatch(/not verified within 12 hours/);
    const p = await payment(b.id);
    expect(p.status).toBe("failed");
    expect(p.note).toMatch(/Not verified within 12 hours/);
    expect(await prisma.hold.findUnique({ where: { id: b.holdId } })).toBeNull();
    expect(notifyBooking).toHaveBeenCalledWith(b.id, "upi_expired", expect.objectContaining({ utr: "912345678901" }));
    expect(notifyStaff).toHaveBeenCalledWith("staff_upi_released", expect.stringContaining(b.id), b.id);
    // Running it again does not notify twice.
    notifyBooking.mockClear();
    notifyStaff.mockClear();
    await run();
    expect(notifyBooking.mock.calls.filter((c) => c[0] === b.id)).toHaveLength(0);
  });

  it("alerts staff once when a payment has waited longer than half the window, and does not release it yet", async () => {
    const b = await upiBooking({ utr: "A12345678901", holdMinutes: 300, updatedHoursAgo: 7 });
    await run();
    expect((await booking(b.id)).status).toBe("pending_payment");
    expect(notifyStaff.mock.calls.filter((c) => c[0] === "staff_upi_alert" && c[2] === b.id)).toHaveLength(1);
    await run();
    expect(notifyStaff.mock.calls.filter((c) => c[0] === "staff_upi_alert" && c[2] === b.id)).toHaveLength(1);
  });

  it("does not alert for a payment that is still young", async () => {
    const b = await upiBooking({ utr: "B12345678901", holdMinutes: 700, updatedHoursAgo: 1 });
    await run();
    expect(notifyStaff.mock.calls.filter((c) => c[2] === b.id)).toHaveLength(0);
  });
});

describe("anti-abuse: unverified-pending cap", () => {
  it("refuses a second payment from the same phone while one is unverified, audits it, and lets the same booking resubmit", async () => {
    const { checkUpiLimit } = await import("@/server/upi-guard");
    const a = await upiBooking({ utr: "C12345678901", phone: "7111111111" });
    const r = await checkUpiLimit({ phone: "7111111111", entity: "Hold", entityId: `${TAG}-x1`, stage: "hold" });
    expect(r).toBe("phone");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { entityId: `${TAG}-x1`, action: "payment.upi_hold_refused" } });
    expect(JSON.stringify(log.details)).not.toContain("7111111111"); // only the last four digits are logged
    expect(await checkUpiLimit({ phone: "7111111111", excludeBookingId: a.id, entity: "Booking", entityId: a.id, stage: "proof" })).toBeNull();
    expect(await checkUpiLimit({ phone: "7222222222", entity: "Hold", entityId: `${TAG}-x2`, stage: "hold" })).toBeNull();
  });

  it("also counts per hashed IP, and the cap is configurable", async () => {
    const { checkUpiLimit } = await import("@/server/upi-guard");
    // The per-IP default is 3 (owner decision): three waiting payments from one address are fine, the fourth is refused.
    await upiBooking({ utr: "D12345678901", phone: "7333333331", ip: "iphash-1" });
    await upiBooking({ utr: "D12345678902", phone: "7333333332", ip: "iphash-1" });
    expect(await checkUpiLimit({ phone: "7444444444", ipHash: "iphash-1", entity: "Hold", entityId: `${TAG}-x3a`, stage: "hold" })).toBeNull();
    await upiBooking({ utr: "D12345678903", phone: "7333333333", ip: "iphash-1" });
    expect(await checkUpiLimit({ phone: "7444444444", ipHash: "iphash-1", entity: "Hold", entityId: `${TAG}-x3`, stage: "hold" })).toBe("ip");
    process.env.THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP = "4";
    expect(await checkUpiLimit({ phone: "7444444444", ipHash: "iphash-1", entity: "Hold", entityId: `${TAG}-x4`, stage: "hold" })).toBeNull();
  });

  it("a payment with no transaction ID yet does not count as unverified", async () => {
    const { checkUpiLimit } = await import("@/server/upi-guard");
    await upiBooking({ utr: null, phone: "7555555555" });
    expect(await checkUpiLimit({ phone: "7555555555", entity: "Hold", entityId: `${TAG}-x5`, stage: "hold" })).toBeNull();
  });
});

describe("manual refunds", () => {
  async function paidAndCancelled(refund: number) {
    const { confirmPayment } = await import("@/server/slots");
    const utr = `E${String(++seq).padStart(5, "0")}${Date.now()}`.slice(0, 18);
    const b = await upiBooking({ utr });
    await confirmPayment(b.orderId, `upi:${utr}`, "staff:Asha", { amount: b.amount, currency: "INR" });
    return { ...b, refund };
  }

  it("a guest cancellation of a UPI booking creates a manual_pending refund record and never calls the UPI refund", async () => {
    const b = await paidAndCancelled(135000);
    const { openManualRefund } = await import("@/server/manual-refund");
    await prisma.booking.update({ where: { id: b.id }, data: { status: "refund_pending", refundAmount: b.refund } });
    const bk = await booking(b.id);
    await prisma.$transaction((tx) => openManualRefund(tx, bk, b.refund));
    await prisma.$transaction((tx) => openManualRefund(tx, bk, b.refund)); // idempotent
    const rows = await prisma.payment.findMany({ where: { bookingId: b.id, kind: "refund" } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "manual_pending", amount: b.refund, provider: "upi" });
    expect(upiSvc.refund).not.toHaveBeenCalled();
  });

  it("the gateway refund path does not crash on UPI: it returns a plain message and changes nothing", async () => {
    const b = await paidAndCancelled(50000);
    await prisma.booking.update({ where: { id: b.id }, data: { status: "refund_pending", refundAmount: 50000 } });
    const { issueGatewayRefund } = await import("@/server/refunds");
    const r = await issueGatewayRefund(b.id, "Asha");
    expect(r.ok).toBe(false);
    expect(upiSvc.refund).not.toHaveBeenCalled();
    expect((await booking(b.id)).status).toBe("refund_pending");
  });

  it("staff mark it paid with their own transaction ID: record closed, booking refunded, guest told, audited; a bad or reused ID is refused", async () => {
    const b = await paidAndCancelled(50000);
    await prisma.booking.update({ where: { id: b.id }, data: { status: "refund_pending", refundAmount: 50000 } });
    const { openManualRefund } = await import("@/server/manual-refund");
    await prisma.$transaction(async (tx) => openManualRefund(tx, await tx.booking.findUniqueOrThrow({ where: { id: b.id } }), 50000));
    const { markRefundedAction } = await import("@/server/admin/manage");
    expect((await markRefundedAction(undefined, form({ bookingId: b.id, reference: "12" })))?.error).toBeTruthy();
    expect((await booking(b.id)).status).toBe("refund_pending");
    expect((await markRefundedAction(undefined, form({ bookingId: b.id, reference: "F12345678901" })))?.ok).toBeTruthy();
    expect((await booking(b.id)).status).toBe("refunded");
    const rec = await prisma.payment.findFirstOrThrow({ where: { bookingId: b.id, kind: "refund" } });
    expect(rec.status).toBe("refunded");
    expect(rec.refundId).toBe("manual:F12345678901");
    expect(notifyBooking).toHaveBeenCalledWith(b.id, "refund_sent", expect.objectContaining({ refundUtr: "F12345678901" }));
    expect((await prisma.auditLog.findFirstOrThrow({ where: { entityId: b.id, action: "refund.recorded" } })).actor).toBe("Asha");
    expect((await markRefundedAction(undefined, form({ bookingId: b.id, reference: "F12345678901" })))?.error).toBeTruthy();
  });
});
