"use client";

import { useEffect, useMemo, useState } from "react";
import type { Dict } from "@/i18n";

type DayStatus = "available" | "full" | "unavailable";

/**
 * Month calendar with live day status from /api/calendar. Available days are
 * selectable; fully booked and unavailable days are shown but disabled.
 */
export function BookingCalendar({
  t,
  packageId,
  duration,
  selected,
  minDate,
  maxDate,
  onSelect,
  refreshKey,
}: {
  t: Dict;
  packageId: string;
  duration: number;
  selected: string;
  minDate: string;
  maxDate: string;
  onSelect: (date: string) => void;
  refreshKey?: number;
}) {
  const [month, setMonth] = useState(selected.slice(0, 7) || minDate.slice(0, 7));
  const [data, setData] = useState<{ key: string; days: Record<string, DayStatus> } | null>(null);
  // The month on screen stays while a live refresh (refreshKey) runs; it is dropped only for another month, package or length.
  const key = `${packageId}|${duration}|${month}`;
  const days = data?.key === key ? data.days : null;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/calendar?month=${month}&packageId=${encodeURIComponent(packageId)}&duration=${duration}`, { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`calendar ${r.status}`);
        return r.json() as Promise<{ days?: Record<string, DayStatus> }>;
      })
      .then((j) => !cancelled && setData({ key, days: j.days ?? {} }))
      // A failed background refresh keeps the month already on screen.
      .catch(() => !cancelled && setData((prev) => (prev?.key === key ? prev : { key, days: {} })));
    return () => {
      cancelled = true;
    };
  }, [key, month, packageId, duration, refreshKey]);

  const grid = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = Sunday
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (string | null)[] = Array.from({ length: (first + 6) % 7 }, () => null); // Monday first
    for (let d = 1; d <= count; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
    return cells;
  }, [month]);

  const shift = (n: number) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const label = new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  // Date Chip strip: the next two weeks at a glance. Day status is known for the month on screen only,
  // so days outside it stay tappable and the slot list tells the truth.
  const strip = useMemo(() => {
    const out: string[] = [];
    const start = new Date(`${minDate}T12:00:00Z`);
    for (let i = 0; i < 14; i++) {
      const d = new Date(start.getTime() + i * 86400_000).toISOString().slice(0, 10);
      if (d > maxDate) break;
      out.push(d);
    }
    return out;
  }, [minDate, maxDate]);
  const canPrev = month > minDate.slice(0, 7);
  const canNext = month < maxDate.slice(0, 7);

  return (
    <div className="rounded-2xl border border-line p-3 sm:p-4" data-testid="calendar">
      <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label={t.book.nextDays} data-testid="date-strip">
        {strip.map((d) => {
          const st = d.slice(0, 7) === month ? (days?.[d] ?? (days ? "unavailable" : undefined)) : undefined;
          const off = st === "full" || st === "unavailable";
          const wd = new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" });
          const monthLong = new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });
          return (
            <button
              key={d}
              type="button"
              className="ts-chip shrink-0"
              style={{ minWidth: 56 }}
              disabled={off}
              data-selected={d === selected}
              aria-pressed={d === selected}
              aria-label={`${wd} ${Number(d.slice(8))} ${monthLong}${off ? `, ${t.book.calendarLegend[st as DayStatus]}` : ""}`}
              data-testid="date-chip"
              data-date={d}
              data-status={st === "full" ? "booked" : undefined}
              onClick={() => onSelect(d)}
            >
              <small>{wd}</small> {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" className="ts-btn ts-btn-ghost h-11 w-11 !p-0" onClick={() => shift(-1)} disabled={!canPrev} aria-label={t.book.prevMonth}>
          ‹
        </button>
        <p className="font-heading text-lg" aria-live="polite">
          {label}
        </p>
        {/* mr-5 keeps this clear of the floating WhatsApp button, which sits in the same bottom-right corner on phones. */}
        <button type="button" className="ts-btn ts-btn-ghost h-11 w-11 !p-0 mr-5 sm:mr-0" onClick={() => shift(1)} disabled={!canNext} aria-label={t.book.nextMonth}>
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs uppercase tracking-wide text-faint" aria-hidden="true">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={label}>
        {grid.map((date, i) => {
          if (!date) return <span key={`e${i}`} />;
          const status: DayStatus = days?.[date] ?? "unavailable";
          const isSel = date === selected;
          const loading = !days;
          return (
            <button
              key={date}
              type="button"
              disabled={loading || status !== "available"}
              onClick={() => onSelect(date)}
              aria-pressed={isSel}
              aria-label={`${Number(date.slice(8))} ${new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}, ${t.book.calendarLegend[status]}`}
              data-date={date}
              data-status={status}
              className={`relative flex h-11 items-center justify-center rounded-xl text-sm tabular-nums transition ${
                isSel
                  ? "bg-brand font-semibold text-on-brand"
                  : status === "available"
                    ? "ts-day-open font-semibold"
                    : status === "full"
                      ? "ts-day-full line-through"
                      : "text-faint/60"
              }`}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="ts-swatch" data-status="available" />
          {t.book.calendarLegend.available}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="ts-swatch" data-status="full" />
          {t.book.calendarLegend.full}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="ts-swatch" data-status="unavailable" />
          {t.book.calendarLegend.unavailable}
        </span>
      </div>
    </div>
  );
}
