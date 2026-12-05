"use client";

import { useEffect, useState } from "react";

/** Live "time left" until an ISO time. Red when under `redUnderHours` (default 2). Shows "overdue" after it. */
export function TimeLeft({ until, redUnderHours = 2 }: { until: string; redUnderHours?: number }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const end = Date.parse(until);
    const tick = () => setLeft(Math.floor((end - Date.now()) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [until]);
  if (left === null) return <span data-testid="time-left">--</span>;
  const urgent = left < redUnderHours * 3600;
  const s = Math.abs(left);
  const text = `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m ${String(s % 60).padStart(2, "0")}s`;
  return (
    <strong className={urgent ? "text-danger" : ""} data-testid="time-left" data-urgent={urgent ? "yes" : "no"}>
      {left <= 0 ? `overdue ${text}` : `${text} left`}
    </strong>
  );
}
