import "server-only";
import { db } from "./db";
import { audit } from "./audit";

export type UpiReleaseResult = { released: false } | { released: true; utr: string; amount: number };

/**
 * Frees the slot of a UPI booking whose payment was not (or could not be) confirmed: payment marked failed with the reason,
 * booking cancelled, hold deleted. Used by staff ("Not received") and by the scheduled job (nobody decided in time).
 *
 * It takes the same row lock on the Payment as `confirmPayment()` and re-checks inside the lock, so a staff "Money received" tick
 * and this release can never both win: whichever runs second finds the payment already decided and does nothing.
 */
export async function releaseUpiBooking(bookingId: string, opts: { actor: string; paymentNote: string; cancelReason: string; auditAction: string }): Promise<UpiReleaseResult> {
  return db.$transaction(async (tx) => {
    const pay = await tx.payment.findFirst({ where: { bookingId, provider: "upi", kind: { not: "refund" }, status: { in: ["pending", "created"] } }, select: { id: true } });
    if (!pay) return { released: false as const };
    await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${pay.id} FOR UPDATE`;
    const p = await tx.payment.findUniqueOrThrow({ where: { id: pay.id }, include: { booking: true } });
    if (!["pending", "created"].includes(p.status) || p.booking.status !== "pending_payment") return { released: false as const };
    const utr = (p.paymentId ?? "").replace(/^upi:/, "");
    await tx.payment.update({ where: { id: p.id }, data: { status: "failed", note: opts.paymentNote } });
    await tx.booking.update({ where: { id: bookingId }, data: { status: "cancelled", cancelledAt: new Date(), cancelReason: opts.cancelReason, holdId: null } });
    if (p.booking.holdId) await tx.hold.deleteMany({ where: { id: p.booking.holdId } });
    await audit(tx, opts.actor, opts.auditAction, "Booking", bookingId, { utr, amount: p.amount, reason: opts.cancelReason });
    return { released: true as const, utr, amount: p.amount };
  });
}
