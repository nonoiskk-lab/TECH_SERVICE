"use client";

import { useEffect } from "react";
import Link, { type LinkProps } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { captureFirstTouch, track, type AnalyticsEvent } from "@/lib/analytics";
import { LOCALE_COOKIE } from "@/i18n";

export function FirstTouch() {
  useEffect(() => {
    captureFirstTouch();
  }, []);
  return null;
}

/** Fires an analytics event once when mounted (e.g. view_package). */
export function TrackOnView({ event, props }: { event: AnalyticsEvent; props?: Record<string, string> }) {
  const key = JSON.stringify(props ?? {});
  useEffect(() => {
    track(event, JSON.parse(key));
  }, [event, key]);
  return null;
}

export function TrackedAnchor({
  event,
  props,
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { event: AnalyticsEvent; props?: Record<string, string> }) {
  return (
    <a
      {...rest}
      onClick={(e) => {
        track(event, props);
        rest.onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}

/**
 * An internal <Link> (keeps client-side navigation) that also fires an analytics event on click, e.g. the
 * "Book now" buttons: the owner wants to know which placement (header, mobile menu, sticky bar) guests use.
 */
export function TrackedLink({
  event,
  props,
  children,
  ...rest
}: LinkProps & { event: AnalyticsEvent; props?: Record<string, string>; children: React.ReactNode; className?: string; "data-testid"?: string }) {
  return (
    <Link
      {...rest}
      onClick={(e) => {
        track(event, props);
        rest.onClick?.(e);
      }}
    >
      {children}
    </Link>
  );
}

export function LocaleToggle({ next, label }: { next: "en" | "hi"; label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      data-testid="locale-toggle"
      className="min-h-11 rounded-full border border-line px-3 text-sm text-muted hover:border-accent hover:text-text"
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=${next}; Max-Age=31536000; Path=/; SameSite=Lax`;
        router.refresh();
      }}
      lang={next === "hi" ? "hi-Latn" : "en"}
    >
      {label}
    </button>
  );
}

/** Renders children except on the given path prefixes (e.g. hide the sticky bar inside checkout). */
export function HideOn({ prefixes, children }: { prefixes: string[]; children: React.ReactNode }) {
  const pathname = usePathname();
  if (prefixes.some((p) => pathname.startsWith(p))) return null;
  return <>{children}</>;
}

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="ts-btn ts-btn-primary w-full text-sm print:hidden" onClick={() => window.print()}>
      {label}
    </button>
  );
}
