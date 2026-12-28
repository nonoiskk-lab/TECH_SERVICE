import "server-only";
import { db } from "@/server/db";
import { resourceRules } from "@/server/catalog";
import { addDays, istDateTime, istToday } from "@/server/slots/time";

const LIVE = ["confirmed", "checked_in", "in_progress", "completed"];

/** Minutes a resource is open over the next `days` days (closures not subtracted). */
function openMinutes(resource: string, days: number) {
  const r = resourceRules(resource);
  const [oh, om] = r.open.split(":").map(Number);
  const [ch, cm] = r.close.split(":").map(Number);
  return days * (ch * 60 + cm - (oh * 60 + om));
}

export async function dashboardMetrics(now = new Date()) {
  const today = istToday(now);
  const monthStart = istDateTime(`${today.slice(0, 7)}-01`, "00:00");
  const weekEnd = istDateTime(addDays(today, 7), "00:00");
  const todayStart = istDateTime(today, "00:00");
  // Sums and per-status counts are computed in the DB (aggregate/groupBy), not by fetching every
  // payment/booking the venue has ever taken into JS just to add them up - that fetch has no natural
  // ceiling and gets slower and costlier every day this stays a live, growing business.
  const [revenueAllAgg, revenueMonthAgg, refundsAllAgg, refundsMonthAgg, pending, upcoming, newCustomers, statusCounts, week] = await Promise.all([
    db.payment.aggregate({ _sum: { amount: true }, where: { status: "captured", kind: { not: "refund" } } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { status: "captured", kind: { not: "refund" }, createdAt: { gte: monthStart } } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { kind: "refund", status: "refunded" } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { kind: "refund", status: "refunded", createdAt: { gte: monthStart } } }),
    db.booking.findMany({ where: { OR: [{ status: "pending_payment" }, { status: { in: ["confirmed", "checked_in"] }, balanceDue: { gt: 0 } }] }, select: { status: true, balanceDue: true } }),
    db.booking.count({ where: { status: { in: ["confirmed", "pending_payment"] }, start: { gte: now, lt: weekEnd } } }),
    db.customer.count({ where: { createdAt: { gte: monthStart } } }),
    db.booking.groupBy({ by: ["status"], where: { createdAt: { gte: monthStart } }, _count: { _all: true } }),
    db.booking.findMany({ where: { status: { in: LIVE }, start: { gte: todayStart, lt: weekEnd } }, select: { resource: true, start: true, end: true } }),
  ]);
  const util = (resource: string) => {
    const used = week.filter((b) => b.resource === resource).reduce((a, b) => a + (b.end.getTime() - b.start.getTime()) / 60_000, 0);
    const open = openMinutes(resource, 7);
    return open ? Math.round((used / open) * 100) : 0;
  };
  const bookingsMonth = statusCounts.reduce((a, s) => a + s._count._all, 0);
  const cancelled = statusCounts.filter((s) => ["cancelled", "refund_pending", "refunded"].includes(s.status)).reduce((a, s) => a + s._count._all, 0);
  return {
    revenueMonth: (revenueMonthAgg._sum.amount ?? 0) - (refundsMonthAgg._sum.amount ?? 0),
    revenueAll: (revenueAllAgg._sum.amount ?? 0) - (refundsAllAgg._sum.amount ?? 0),
    pendingPayments: pending.filter((b) => b.status === "pending_payment").length,
    balanceDue: pending.filter((b) => b.status !== "pending_payment").reduce((a, b) => a + b.balanceDue, 0),
    upcoming7: upcoming,
    theatreUtil: util("room"),
    studioUtil: util("studio"),
    newCustomers,
    cancellationRate: bookingsMonth ? Math.round((cancelled / bookingsMonth) * 100) : 0,
    cancelledMonth: cancelled,
    bookingsMonth,
  };
}
