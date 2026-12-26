"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatINR } from "@/lib/pricing";

type LiveBooking = { id: string; guestName: string; packageName: string; total: number; status: string; createdAt: string; source: string };

/**
 * Polls for bookings created since this tab opened and pops up a toast the moment one lands, on every
 * admin page (mounted once in the admin layout) — so staff logged in from anywhere see a new booking
 * without reloading or going looking for it. Toasts stay until dismissed; a long-idle tab just caps
 * the list rather than losing the oldest unseen one silently.
 */
export function LiveBookings() {
  const [toasts, setToasts] = useState<LiveBooking[]>([]);
  const sinceRef = useRef(new Date().toISOString());

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      try {
        const r = await fetch(`/api/admin/live-bookings?since=${encodeURIComponent(sinceRef.current)}`, { cache: "no-store" });
        if (stopped || !r.ok) return;
        const j = (await r.json()) as { serverNow: string; bookings: LiveBooking[] };
        sinceRef.current = j.serverNow;
        if (j.bookings.length > 0) setToasts((t) => [...j.bookings, ...t].slice(0, 8));
      } catch {
        /* the next tick tries again */
      }
    };
    void poll();
    const id = setInterval(poll, 10_000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, []);

  if (toasts.length === 0) return null;
  const dismiss = (id: string) => setToasts((t) => t.filter((x) => x.id !== id));
  return (
    <div className="fixed bottom-4 right-4 z-40 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite" data-testid="live-bookings">
      {toasts.map((b) => (
        <div key={b.id} className="ts-card flex items-start gap-2 border-2 border-accent p-3 text-sm shadow-lg" data-testid="live-booking-toast">
          <Link href={`/admin/bookings/${b.id}`} className="min-w-0 flex-1" onClick={() => dismiss(b.id)}>
            <p className="font-bold">New booking: {b.guestName}</p>
            <p className="truncate text-muted">
              {b.packageName} · {formatINR(b.total)} · {b.source === "admin" ? "added by staff" : "from the site"}
            </p>
          </Link>
          <button type="button" className="shrink-0 text-faint" onClick={() => dismiss(b.id)} aria-label="Dismiss" data-testid="live-booking-dismiss">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
