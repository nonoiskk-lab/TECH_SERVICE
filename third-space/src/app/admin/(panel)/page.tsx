import Link from "next/link";
import { contact, isLegalGateOpen } from "@/config/site";
import { missingLegalFields, policyStatus } from "@/config/policies";
import { db } from "@/server/db";
import { dashboardMetrics } from "@/server/admin/metrics";
import { requireRole } from "@/server/admin/auth";
import { formatINR } from "@/lib/pricing";
import { paymentMode } from "@/server/payments";
import { checkEnv, fatalProblems } from "@/lib/env-check";
import { fromPrice } from "@/config/packages";
import { addDays, istDateTime, istToday } from "@/server/slots/time";
import { BookingTable } from "@/components/admin/booking-table";
import { DayLanes } from "@/components/admin/day-lanes";
import { Card, H1 } from "@/components/admin/ui";

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  await requireRole("dashboard");
  const sp = await searchParams;
  const m = await dashboardMetrics();
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : istToday();
  const from = istDateTime(date, "00:00");
  const to = istDateTime(addDays(date, 1), "00:00");
  const upiToVerify = await db.payment.count({ where: { provider: "upi", status: "pending", booking: { status: "pending_payment" } } });
  const [bookings, openIncidents, queued, paidAfterExpiry, collectedToday] = await Promise.all([
    db.booking.findMany({ where: { start: { gte: from, lt: to } }, orderBy: { start: "asc" } }),
    db.incident.count({ where: { status: "open" } }),
    db.notification.count({ where: { status: "queued" } }),
    db.auditLog.count({ where: { action: "payment.captured_after_hold_expired" } }),
    db.payment.aggregate({ where: { status: "captured", kind: { in: ["advance", "full", "balance"] }, createdAt: { gte: from, lt: to } }, _sum: { amount: true } }),
  ]);
  const liveToday = bookings.filter((b) => ["confirmed", "checked_in", "in_progress", "completed"].includes(b.status));
  const bookedValue = liveToday.reduce((a, b) => a + b.total, 0);

  const missing = missingLegalFields();
  const envRows = checkEnv(process.env);
  const mode = paymentMode();
  const venueWithPaidPackages = mode === "venue" && Number.isFinite(fromPrice()) && fromPrice() > 0;
  const checks: { label: string; ok: boolean; note: string; id?: string }[] = [
    { label: "Legal Gate (theatre)", ok: true, note: isLegalGateOpen() ? "Open: theatre bookable" : "Closed: theatre hidden" },
    { label: "Policy text approved by advocate", ok: policyStatus() === "final", note: policyStatus() === "final" ? "POLICY_STATUS=final" : "Draft banner shown (POLICY_STATUS)" },
    { label: "Legal entity and grievance details", ok: missing.length === 0, note: missing.length ? `Missing: ${missing.join(", ")}` : "Set" },
    { label: "Public phone / WhatsApp / address", ok: !!(contact.phone && contact.addressLine), note: contact.phone && contact.addressLine ? "Set" : "THIRD_SPACE_PHONE / THIRD_SPACE_ADDRESS_LINE missing" },
    // Payments, UPI, notifications, cron, OTP and SITE_URL come from one tested place (src/lib/env-check.ts).
    ...envRows.map((r) => ({ label: r.label, ok: r.ok, note: r.note, id: r.id })),
  ];

  const fatal = fatalProblems(envRows);
  return (
    <>
      {fatal.length > 0 && (
        <div className="mb-4 rounded-xl border-2 border-danger bg-raised p-3 text-sm" role="alert" data-testid="env-fatal-banner">
          <p className="font-bold text-danger">Setup problem: the site will not start in production until this is fixed</p>
          <ul className="mt-1 list-disc pl-5">
            {fatal.map((p) => (
              <li key={p.id}>
                <strong>{p.label}:</strong> {p.note}
              </li>
            ))}
          </ul>
        </div>
      )}
      {venueWithPaidPackages && (
        <p className="mb-4 rounded-xl border-2 border-danger bg-raised p-3 text-sm font-bold text-danger" role="alert" data-testid="venue-mode-banner">
          No advance is being collected online. The site is in pay-at-venue mode while paid packages can be booked (from {formatINR(fromPrice())}). Set PAYMENTS_MODE=upi to start
          collecting through the venue&apos;s Axis Bank UPI QR.
        </p>
      )}
      {upiToVerify > 0 && (
        <p className="mb-4 rounded-xl border border-brand bg-raised p-3 text-sm font-semibold" role="status" data-testid="upi-queue-notice">
          {upiToVerify} UPI payment{upiToVerify === 1 ? "" : "s"} waiting to be checked.{" "}
          <Link href="/admin/payments#upi" className="underline">
            Open the list
          </Link>
        </p>
      )}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <H1>Bookings on {date}</H1>
        <form className="flex gap-2">
          <input type="date" name="date" defaultValue={date} className="ts-input w-auto" aria-label="Date" />
          <button className="ts-btn ts-btn-ghost text-sm">Show</button>
        </form>
      </div>
      {typeof sp.denied === "string" && <p className="ts-card mb-4 p-3 text-sm text-danger">Your role cannot open that page.</p>}
      <dl className="mb-6 grid gap-3 sm:grid-cols-3" data-testid="day-stats">
        <div className="ts-card ts-stat">
          <dt>Bookings on {date}</dt>
          <dd>
            <span data-testid="stat-bookings">{liveToday.length}</span>
            <small>{bookings.length - liveToday.length > 0 ? `${bookings.length - liveToday.length} waiting or cancelled` : "all live"}</small>
          </dd>
        </div>
        <div className="ts-card ts-stat">
          <dt>Advance collected</dt>
          <dd>
            <span data-testid="stat-collected">{formatINR(collectedToday._sum.amount ?? 0)}</span>
            <small>payments received that day</small>
          </dd>
        </div>
        <div className="ts-card ts-stat">
          <dt>Booked value</dt>
          <dd>
            <span data-testid="stat-value">{formatINR(bookedValue)}</span>
            <small>total of live bookings</small>
          </dd>
        </div>
      </dl>
      <Card title="Day calendar">
        <DayLanes rows={bookings.filter((b) => !["cancelled", "stopped", "refunded", "refund_pending", "no_show"].includes(b.status))} />
      </Card>
      <div className="mb-6" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="kpis">
        {[
          ["Revenue this month", formatINR(m.revenueMonth)],
          ["Revenue all time", formatINR(m.revenueAll)],
          ["Upcoming 7 days", String(m.upcoming7)],
          ["Pending payments", `${m.pendingPayments} · due ${formatINR(m.balanceDue)}`],
          ["Theatre utilisation (7 days)", `${m.theatreUtil}%`],
          ["Podcast utilisation (7 days)", `${m.studioUtil}%`],
          ["New customers this month", String(m.newCustomers)],
          ["Cancellations this month", `${m.cancelledMonth} of ${m.bookingsMonth} (${m.cancellationRate}%)`],
        ].map(([k, v]) => (
          <dl key={k} className="ts-card ts-stat">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </dl>
        ))}
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Link href="/admin/incidents" className="ts-card p-4 hover:border-accent">
          <p className="text-sm text-muted">Open incidents</p>
          <p className="text-3xl font-extrabold" data-testid="open-incidents">{openIncidents}</p>
        </Link>
        <Link href="/admin/notifications" className="ts-card p-4 hover:border-accent">
          <p className="text-sm text-muted">Messages to send</p>
          <p className="text-3xl font-extrabold">{queued}</p>
        </Link>
        <Link href="/admin/audit?action=payment.captured_after_hold_expired" className="ts-card p-4 hover:border-accent">
          <p className="text-sm text-muted">Paid after hold expired (refund/rebook)</p>
          <p className={`text-3xl font-extrabold ${paidAfterExpiry ? "text-danger" : ""}`}>{paidAfterExpiry}</p>
        </Link>
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title="Schedule">
          <BookingTable rows={bookings} empty="No bookings on this date." />
        </Card>
        <Card title="Go-live readiness" testId="readiness">
          <ul className="space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.label} className="flex gap-2" data-testid={c.id ? `check-${c.id}` : undefined} data-ok={c.ok ? "yes" : "no"}>
                <span aria-hidden="true" className={c.ok ? "text-ok" : "font-bold text-danger"}>
                  {c.ok ? "✓" : "!"}
                </span>
                <span>
                  <span className="font-semibold">{c.label}</span>
                  <span className="block text-muted">{c.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
