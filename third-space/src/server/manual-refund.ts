import "server-only";
import type { Prisma } from "@prisma/client";

export const MANUAL_PENDING = "manual_pending";

/**
 * UPI has no refund API: a refund is staff sending money back by hand. When a booking that was paid by UPI is cancelled with a refund due,
 * this writes the refund record in "manual_pending" so it shows in /admin "Refunds to pay out" and cannot be forgotten. Staff later mark it
 * paid with their own transaction ID (markRefundedAction). Idempotent: one open record per booking.
 */
export async function openManualRefund(tx: Prisma.TransactionClient, booking: { id: string; paymentProvider: string | null }, amount: number): Promise<boolean> {
  if (booking.paymentProvider !== "upi" || amount <= 0) return false;
  await tx.payment.upsert({
    where: { refundId: `${MANUAL_PENDING}:${booking.id}` },
    create: { bookingId: booking.id, provider: "upi", kind: "refund", refundId: `${MANUAL_PENDING}:${booking.id}`, amount, status: MANUAL_PENDING, note: "UPI refund to be paid out by hand" },
    update: {},
  });
  return true;
}
