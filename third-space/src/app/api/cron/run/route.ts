import { timingSafeEqual } from "node:crypto";
import { reconcilePayments } from "@/server/reconcile";
import { expireMembership } from "@/server/credits";
import { db } from "@/server/db";
import { audit } from "@/server/audit";
import { deliver, notifyBooking, notifyStaff } from "@/server/notify";
import { releaseUpiBooking } from "@/server/upi-release";
import { booking as bookingCfg } from "@/config/site";
import { paiseToInput as rupees } from "@/lib/money";
import { ensureCatalog } from "@/server/catalog";

/**
 * Scheduled jobs. Call every 15 minutes with `Authorization: Bearer $CRON_SECRET`
 * (Vercel Cron sends this header; on the Hobby plan Vercel runs crons once a
 * day, so use an external scheduler such as cron-job.org for 15-minute runs).
 */
function authorised(req: Request) {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (!secret) return false;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return got.length === secret.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

async function run() {
  await ensureCatalog();
  const now = new Date();
  const report: Record<string, number> = {};
  const settings = (await db.setting.findUnique({ where: { key: "notifications" } }))?.value as { reminder24h?: boolean; reminder2h?: boolean; feedbackAfterHours?: number } | undefined;

  // 1. Online payments never finished: nudge once, then release the slot.
  const pending = await db.booking.findMany({ where: { status: "pending_payment" } });
  for (const b of pending) {
    const hold = b.holdId ? await db.hold.findUnique({ where: { id: b.holdId } }) : null;
    const ageMin = (now.getTime() - b.createdAt.getTime()) / 60_000;
    // UPI payment the guest says they sent: staff must decide inside upiVerifyHours. Never confirmed here, only released or flagged.
    const upiChecking = await db.payment.findFirst({ where: { bookingId: b.id, provider: "upi", kind: { not: "refund" }, status: "pending" } });
    if (upiChecking) {
      if (!hold || hold.expiresAt <= now) {
        const r = await releaseUpiBooking(b.id, {
          actor: "system",
          paymentNote: `Not verified within ${bookingCfg.upiVerifyHours} hours, released by the scheduled job`,
          cancelReason: `UPI payment not verified within ${bookingCfg.upiVerifyHours} hours`,
          auditAction: "payment.upi_expired_unverified",
        });
        if (r.released) {
          await notifyBooking(b.id, "upi_expired", { utr: r.utr, amount: r.amount });
          await notifyStaff("staff_upi_released", `Booking ${b.id} (${b.guestName}, ${b.guestPhone}) was released because nobody verified its UPI payment of Rs ${rupees(r.amount)} (transaction ID ${r.utr}) within ${bookingCfg.upiVerifyHours} hours. The guest was told to contact us. If the money did arrive, rebook the guest or refund them.`, b.id);
          report.upiReleased = (report.upiReleased ?? 0) + 1;
        }
      } else if (now.getTime() - upiChecking.updatedAt.getTime() > (bookingCfg.upiVerifyHours * 3600_000) / 2 && !(await db.auditLog.findFirst({ where: { entity: "Booking", entityId: b.id, action: "payment.upi_staff_alerted" } }))) {
        await notifyStaff("staff_upi_alert", `Booking ${b.id} (${b.guestName}, ${b.guestPhone}) has a UPI payment of Rs ${rupees(upiChecking.amount)} waiting to be checked for more than half of the ${bookingCfg.upiVerifyHours}-hour window. The slot is released at ${hold.expiresAt.toISOString()} if nobody decides. Open Admin > Payments > To verify.`, b.id);
        await audit(null, "system", "payment.upi_staff_alerted", "Booking", b.id, { waitingSince: upiChecking.updatedAt });
        report.upiAlerts = (report.upiAlerts ?? 0) + 1;
      }
      continue;
    }
    if (hold && hold.expiresAt > now) {
      if (ageMin > 5 && !(await db.notification.findFirst({ where: { bookingId: b.id, kind: "payment_pending" } }))) await notifyBooking(b.id, "payment_pending");
      continue;
    }
    await db.$transaction([
      db.booking.update({ where: { id: b.id }, data: { status: "cancelled", cancelledAt: now, cancelReason: "Payment not completed before the hold expired", holdId: null } }),
      db.hold.deleteMany({ where: { id: b.holdId ?? "" } }),
      db.payment.updateMany({ where: { bookingId: b.id, status: { in: ["created", "pending"] } }, data: { status: "failed", note: "expired" } }),
    ]);
    await audit(null, "system", "booking.payment_expired", "Booking", b.id);
    report.expired = (report.expired ?? 0) + 1;
  }

  // 2. Reminders (only when the booking was made earlier than the reminder point).
  const upcoming = await db.booking.findMany({ where: { status: "confirmed", start: { gt: now, lt: new Date(now.getTime() + 24 * 3600_000) } } });
  for (const b of upcoming) {
    const lead = b.start.getTime() - now.getTime();
    const made = b.start.getTime() - b.createdAt.getTime();
    const sent = new Set((await db.notification.findMany({ where: { bookingId: b.id, kind: { in: ["reminder_24h", "reminder_2h"] } } })).map((n) => n.kind));
    if (settings?.reminder2h !== false && lead <= 2 * 3600_000 && made > 2 * 3600_000 && !sent.has("reminder_2h")) {
      await notifyBooking(b.id, "reminder_2h");
      report.reminder2h = (report.reminder2h ?? 0) + 1;
    } else if (settings?.reminder24h !== false && lead > 2 * 3600_000 && made > 24 * 3600_000 && !sent.has("reminder_24h")) {
      await notifyBooking(b.id, "reminder_24h");
      report.reminder24h = (report.reminder24h ?? 0) + 1;
    }
  }

  // 3. Feedback after completed sessions.
  const after = (settings?.feedbackAfterHours ?? 3) * 3600_000;
  const done = await db.booking.findMany({ where: { status: "completed", end: { lt: new Date(now.getTime() - after), gt: new Date(now.getTime() - 7 * 86400_000) } } });
  for (const b of done) {
    if (!(await db.notification.findFirst({ where: { bookingId: b.id, kind: "feedback_request" } }))) {
      await notifyBooking(b.id, "feedback_request");
      report.feedback = (report.feedback ?? 0) + 1;
    }
  }

  // 4. Retry queued messages that are due.
  const queued = await db.notification.findMany({ where: { status: "queued", sendAfter: { lte: now } }, take: 100 });
  for (const n of queued) await deliver(n.id).catch(() => undefined);

  // 5. Retention: expired recording links past their delete date; old holds and rate-limit rows.
  const purge = await db.recordingFile.deleteMany({ where: { deleteAfter: { lt: now } } });
  report.recordingsPurged = purge.count;
  await db.hold.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 3600_000) }, NOT: { id: { in: pending.map((p) => p.holdId ?? "") } } } });
  await db.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - 86400_000) } } });

  // 6. Memberships past validity.
  const lapsed = await db.creatorMembership.findMany({ where: { status: "active", validUntil: { lt: now } }, select: { id: true } });
  for (const m of lapsed) {
    await db.$transaction(async (tx) => {
      await expireMembership(tx, m.id); // writes off the remaining minutes in the ledger (idempotent)
      await tx.creatorMembership.update({ where: { id: m.id }, data: { status: "expired" } });
    });
  }
  report.membershipsExpired = lapsed.length;
  // 7. Payment reconciliation (missed webhooks, guests who closed the tab).
  const rec = await reconcilePayments();
  report.reconcileChecked = rec.checked;
  report.reconcileRecovered = rec.confirmed;
  report.reconcileMismatched = rec.mismatched;
  report.reconcileErrors = rec.errors;
  return report;
}

export async function GET(req: Request) {
  if (!authorised(req)) return new Response("Unauthorized", { status: 401 });
  return Response.json({ ok: true, ...(await run()) });
}
export const POST = GET;
