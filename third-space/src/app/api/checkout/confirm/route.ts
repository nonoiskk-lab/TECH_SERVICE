import { confirmPayment, paymentService } from "@/server/slots";
import { ensureCatalog } from "@/server/catalog";
import { notifyBooking } from "@/server/notify";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { json } from "@/lib/api";

/**
 * Browser callback after Razorpay Checkout. The signature is verified on the
 * server; the frontend's word is never trusted. The webhook does the same
 * job if this call never arrives.
 */
export async function POST(req: Request) {
  await ensureCatalog();
  const body = (await req.json().catch(() => ({}))) as { orderId?: string; paymentId?: string; signature?: string };
  if (typeof body.orderId !== "string") return json({ error: "BAD_REQUEST" }, 400);
  const verified = await paymentService().verify({ orderId: body.orderId, paymentId: body.paymentId, signature: body.signature });
  if (!verified.ok) {
    await audit(null, "guest", "payment.verify_failed", "Payment", body.orderId);
    return json({ error: "PAYMENT_NOT_CONFIRMED" }, 402);
  }
  // Razorpay: read the payment back from the gateway, check the exact amount, and capture it if it was only authorised.
  const svc = paymentService();
  let gateway: { amount: number; currency?: string } | undefined;
  if (svc.settle && verified.paymentId) {
    const row = await db.payment.findUnique({ where: { orderId: body.orderId }, select: { amount: true } });
    try {
      const s = await svc.settle(verified.paymentId, row?.amount ?? 0);
      if (!s.ok) {
        await audit(null, "guest", "payment.settle_failed", "Payment", body.orderId, { status: s.status, amount: s.amount, currency: s.currency });
        return json({ error: "PAYMENT_NOT_CONFIRMED" }, 402);
      }
      if (typeof s.amount === "number") gateway = { amount: s.amount, currency: s.currency };
    } catch (e) {
      // Gateway unreachable: the booking stays pending; the webhook or the reconciliation job completes it if the guest really paid.
      await audit(null, "guest", "payment.settle_error", "Payment", body.orderId, { error: (e as Error).message.slice(0, 120) });
      return json({ error: "GATEWAY_UNAVAILABLE" }, 502);
    }
  }
  const r = await confirmPayment(body.orderId, verified.paymentId, "guest", gateway);
  if (r.state === "unknown_order") return json({ error: "ORDER_UNKNOWN" }, 404);
  if (r.state === "amount_mismatch") return json({ error: "PAYMENT_NOT_CONFIRMED" }, 402);
  if (r.fresh) await notifyBooking(r.bookingId, r.state === "confirmed" ? "payment_received" : "payment_issue");
  if (r.state === "refund_pending") return json({ error: "HOLD_EXPIRED", bookingId: r.bookingId }, 410);
  return json({ bookingId: r.bookingId, token: r.token });
}
