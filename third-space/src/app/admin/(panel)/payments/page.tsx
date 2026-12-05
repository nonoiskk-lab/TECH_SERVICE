import Link from "next/link";
import { db } from "@/server/db";
import { requireRole } from "@/server/admin/auth";
import { formatINR } from "@/lib/pricing";
import { Card, fmtDateTime, H1, minutesAgo, Status } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/action-form";
import { confirmUpiPaymentAction, markRefundedAction, rejectUpiPaymentAction } from "@/server/admin/manage";
import { TimeLeft } from "@/components/admin/time-left";

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  await requireRole("payments");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const upiQueue = await db.payment.findMany({
    where: { provider: "upi", status: "pending", booking: { status: "pending_payment" } },
    include: { booking: { select: { id: true, guestName: true, guestPhone: true, guestEmail: true, start: true, holdId: true } } },
    orderBy: { updatedAt: "asc" },
  });
  const holds = await db.hold.findMany({ where: { id: { in: upiQueue.map((p) => p.booking.holdId ?? "") } }, select: { id: true, expiresAt: true } });
  const holdEnds = new Map(holds.map((h) => [h.id, h.expiresAt]));
  // Most urgent first: the slot whose hold runs out soonest.
  upiQueue.sort((a, b) => (holdEnds.get(a.booking.holdId ?? "")?.getTime() ?? Infinity) - (holdEnds.get(b.booking.holdId ?? "")?.getTime() ?? Infinity));
  const [rows, refundsDue, stale] = await Promise.all([
    db.payment.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: 300 }),
    db.booking.findMany({ where: { status: "refund_pending" }, orderBy: { cancelledAt: "desc" } }),
    db.payment.count({ where: { status: "created", createdAt: { lt: minutesAgo(30) } } }),
  ]);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <H1>Payments</H1>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download from a route handler */}
        <a href="/admin/export/payments" className="ts-btn ts-btn-ghost text-sm">
          Export CSV
        </a>
      </div>
      {(upiQueue.length > 0 || process.env.PAYMENTS_MODE === "upi") && (
        <div className="mb-4" id="upi">
          <Card title={`To verify (${upiQueue.length})`} testId="upi-queue">
            <p className="mb-3 text-sm text-muted">
              The guest says they paid and gave the UPI transaction ID. Open your bank or UPI app, find that transaction, and check the amount. Confirm only
              when the money is in the account. If it is not there, press Not received and the slot is freed.
            </p>
            {upiQueue.length === 0 ? (
              <p className="text-sm text-muted">Nothing waiting.</p>
            ) : (
              <ul className="divide-y divide-line/60 text-sm">
                {upiQueue.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3" data-testid="upi-row">
                    <span>
                      <Link href={`/admin/bookings/${p.booking.id}`} className="font-semibold underline">
                        {p.booking.id}
                      </Link>{" "}
                      · {p.booking.guestName} · {p.booking.guestPhone}
                      <br />
                      Expected <strong data-testid="upi-row-amount">{formatINR(p.amount)}</strong> · UTR <strong data-testid="upi-row-utr">{(p.paymentId ?? "").replace(/^upi:/, "")}</strong>
                      <br />
                      <span className="text-muted">
                        Submitted {fmtDateTime(p.updatedAt)}
                        {p.booking.holdId && holdEnds.get(p.booking.holdId) ? " · " : ""}
                      </span>
                      {p.booking.holdId && holdEnds.get(p.booking.holdId) && (
                        <>
                          <span data-testid="upi-row-deadline"><TimeLeft until={holdEnds.get(p.booking.holdId)!.toISOString()} /></span>
                          <span className="text-muted"> (slot released at {fmtDateTime(holdEnds.get(p.booking.holdId)!)})</span>
                        </>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-2">
                      <ActionForm action={confirmUpiPaymentAction} submit="Money received" className="space-y-0" testId="upi-confirm">
                        <input type="hidden" name="bookingId" value={p.booking.id} />
                      </ActionForm>
                      <ActionForm action={rejectUpiPaymentAction} submit="Not received" danger className="space-y-0" testId="upi-reject">
                        <input type="hidden" name="bookingId" value={p.booking.id} />
                      </ActionForm>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card title="Transactions">
          <form className="mb-3 flex gap-2">
            <select name="status" defaultValue={status} className="ts-input w-44" aria-label="Status">
              {["", "created", "captured", "pending", "failed", "refunded"].map((s) => (
                <option key={s} value={s}>
                  {s || "Any status"}
                </option>
              ))}
            </select>
            <button className="ts-btn ts-btn-ghost text-sm">Filter</button>
          </form>
          <ul className="divide-y divide-line/60 text-sm" data-testid="payment-rows">
            {rows.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link href={`/admin/bookings/${p.bookingId}`} className="underline">
                    {p.bookingId}
                  </Link>{" "}
                  · {p.kind} · {p.provider} {p.paymentId ?? p.orderId ?? ""} · {fmtDateTime(p.createdAt)}
                </span>
                <span className="flex items-center gap-2">
                  {p.kind === "refund" ? "−" : ""}
                  {formatINR(p.amount)} <Status value={p.status} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-4">
          <Card title="Refunds to pay out" testId="refunds-due">
            {refundsDue.length === 0 && <p className="text-sm text-muted">None.</p>}
            <p className="mb-2 text-sm text-muted">UPI refunds are sent by hand. Send the money from your UPI app, then type your own transaction ID for that refund.</p>
            <ul className="divide-y divide-line/60 text-sm">
              {refundsDue.map((b) => {
                const manual = b.paymentProvider === "upi";
                return (
                  <li key={b.id} className="space-y-1 py-3" data-testid="refund-row">
                    <Link href={`/admin/bookings/${b.id}`} className="font-semibold underline">
                      {b.id}
                    </Link>{" "}
                    · <strong data-testid="refund-amount">{formatINR(b.refundAmount ?? b.advancePaid)}</strong> · {b.cancelReason}
                    <br />
                    <span data-testid="refund-contact">
                      {b.guestName} · {b.guestPhone} · {b.guestEmail}
                    </span>
                    {manual && (
                      <ActionForm action={markRefundedAction} submit="Mark refund paid" className="mt-2 flex flex-wrap items-end gap-2" testId="refund-mark-paid">
                        <input type="hidden" name="bookingId" value={b.id} />
                        <label className="text-sm">
                          Your UPI transaction ID for this refund
                          <input name="reference" className="ts-input mt-1 w-56" autoComplete="off" data-testid="refund-utr" />
                        </label>
                      </ActionForm>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title="Reconciliation">
            <p className="text-sm text-muted">
              Orders created more than 30 minutes ago and never paid: <strong>{stale}</strong>. They are released by the scheduled job. Compare captured
              payments here with your bank or UPI app statement each week (export CSV). In UPI mode nothing is matched by a gateway: staff confirmation is the
              only check.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
