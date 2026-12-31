import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/audit";
import { booking as bookingCfg, siteUrl } from "@/config/site";
import { paiseToInput as rupees } from "@/lib/money";
import { clientKey, rateLimit } from "@/server/rate-limit";
import { json } from "@/lib/api";
import { cleanUtr, isValidUtr } from "@/lib/upi";
import { paymentMode } from "@/server/payments";
import { checkUpiLimit, ipHashOf } from "@/server/upi-guard";
import { notifyBooking, notifyStaff } from "@/server/notify";

const Body = z.object({ bookingId: z.string().min(3).max(40), token: z.string().min(8).max(80), utr: z.string().max(60) });

/**
 * UPI mode: the guest says they paid and gives the UPI transaction ID (UTR). This does NOT confirm the booking. It records the ID,
 * keeps the slot held for staff to check that the money arrived (hours set by booking.upiVerifyHours), and puts the payment in the
 * "to verify" list. A transaction ID can be used for one booking only.
 */
export async function POST(req: Request) {
  if (paymentMode() !== "upi") return json({ error: "NOT_AVAILABLE" }, 404);
  if (!(await rateLimit(await clientKey("upi-proof"), 12, 600))) return json({ error: "RATE_LIMITED" }, 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "BAD_REQUEST" }, 400);
  const { bookingId, token, utr } = parsed.data;
  if (!isValidUtr(utr)) return json({ error: "UTR_INVALID" }, 400);
  const clean = cleanUtr(utr);

  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { payments: true } });
  // The booking token (from the confirmation link) proves this guest made the booking.
  if (!b || b.accessToken !== token) return json({ error: "NOT_FOUND" }, 404);
  if (b.status !== "pending_payment") return json({ error: "NOT_WAITING_FOR_PAYMENT" }, 409);
  const pay = b.payments.find((p) => p.provider === "upi" && p.kind !== "refund" && (p.status === "created" || p.status === "pending"));
  if (!pay) return json({ error: "NOT_WAITING_FOR_PAYMENT" }, 409);
  const hold = b.holdId ? await db.hold.findUnique({ where: { id: b.holdId } }) : null;
  if (!hold || hold.expiresAt <= new Date()) return json({ error: "HOLD_EXPIRED" }, 410);

  // Saying "I paid" keeps the slot for hours. Do not extend it if this person already has another payment waiting for staff.
  const stored = (b.utm as Record<string, string> | null)?._ip;
  const ipHash = stored ?? ipHashOf(await clientKey("upi"));
  if (await checkUpiLimit({ phone: b.guestPhone, ipHash, excludeBookingId: b.id, entity: "Booking", entityId: b.id, stage: "proof" })) return json({ error: "UPI_PENDING_LIMIT" }, 409);

  try {
    await db.$transaction([
      db.payment.update({ where: { id: pay.id }, data: { paymentId: `upi:${clean}`, status: "pending", note: `Guest gave UPI transaction ID ${clean}` } }),
      db.hold.update({ where: { id: hold.id }, data: { expiresAt: new Date(Date.now() + bookingCfg.upiVerifyHours * 3600_000) } }),
    ]);
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      await audit(null, "guest", "payment.upi_utr_reused", "Booking", b.id, { utr: clean });
      return json({ error: "UTR_USED" }, 409);
    }
    throw e;
  }
  await audit(null, "guest", "payment.upi_proof_submitted", "Booking", b.id, { utr: clean, amount: pay.amount });
  // Message to the number the guest gave: "we got your payment details, confirming soon". Sent now if WhatsApp/email are
  // connected; otherwise it waits in /admin/notifications for staff to send with one tap. A failure here never blocks the guest.
  await notifyBooking(b.id, "payment_submitted", { utr: clean, amount: pay.amount }).catch(() => undefined);
  // Staff otherwise only hear about this from the daily reconciliation job (hours later) or by happening to check
  // Admin > Payments themselves. Alert them the moment the transaction ID lands, so the only delay left is a human
  // actually looking at it, not the staff not knowing there is anything to look at.
  await notifyStaff(
    "staff_upi_submitted",
    `Booking ${b.id} (${b.guestName}, ${b.guestPhone}) has a UPI payment of Rs ${rupees(pay.amount)} (transaction ID ${clean}) waiting to be checked. Open Admin > Payments > To verify: ${siteUrl()}/admin/payments`,
    b.id,
  ).catch(() => undefined);
  return json({ ok: true, verifyHours: bookingCfg.upiVerifyHours });
}
