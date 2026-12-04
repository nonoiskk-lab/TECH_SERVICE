import Image from "next/image";
import Link from "next/link";
import type { Dict } from "@/i18n";
import type { Locale } from "@/config/site";
import { LocaleToggle } from "./client-bits";
import { isBookingOnly } from "@/lib/site-mode";

/**
 * The official THIRD SPACE logo (owner-supplied, traced to vector: public/brand/third-space-logo*.svg).
 * It already contains the name, so it is used on its own; the surrounding link carries the accessible name.
 * "white" is the one-colour version for dark or orange bands.
 */
export function BrandLogo({ className = "h-12 w-12", tone = "ink" }: { className?: string; tone?: "ink" | "white" }) {
  return (
    <Image
      src={tone === "white" ? "/brand/third-space-logo-white.svg" : "/brand/third-space-logo.svg"}
      alt=""
      width={1254}
      height={1254}
      unoptimized
      priority
      className={`shrink-0 ${className}`}
    />
  );
}

export function Wordmark({ className = "", tone = "ink", size = "h-14 w-14 sm:h-[4.25rem] sm:w-[4.25rem]" }: { className?: string; tone?: "ink" | "white"; size?: string }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <BrandLogo className={size} tone={tone} />
      <span className="sr-only">THIRD SPACE</span>
    </span>
  );
}

export function SiteHeader({ t, locale }: { t: Dict; locale: Locale }) {
  const only = isBookingOnly();
  const links = only ? [] : [
    { href: "/private-theatre", label: t.nav.watch },
    { href: "/podcast-studio", label: t.nav.create },
    { href: "/creative-studio", label: t.nav.creative },
    { href: "/pricing", label: t.nav.pricing },
  ];
  const more = only
    ? [
        { href: "/my-booking", label: t.nav.myBooking },
        { href: "/account", label: t.nav.account },
        { href: "/contact", label: t.nav.contact },
        { href: "/policies", label: t.nav.policies },
      ]
    : [
    { href: "/creator-plans", label: t.nav.plans },
    { href: "/gallery", label: t.nav.gallery },
    { href: "/contact", label: t.nav.contact },
    { href: "/visit", label: t.nav.visit },
    { href: "/account", label: t.nav.account },
    { href: "/about", label: t.nav.about },
    { href: "/faqs", label: t.nav.faqs },
    { href: "/my-booking", label: t.nav.myBooking },
    { href: "/policies", label: t.nav.policies },
  ];
  return (
    <header className="ts-topbar ts-band-dark">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">
        {t.nav.skip}
      </a>
      <div className="mx-auto flex h-20 max-w-[1320px] items-center justify-between gap-3 px-4 lg:px-6">
        <Link href={only ? "/book" : "/"} aria-label="THIRD SPACE home" className="flex min-h-11 items-center">
          <Wordmark tone="white" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 min-[1340px]:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap px-2.5 py-5 text-[13px] font-bold uppercase tracking-[0.09em] text-text underline-offset-[10px] transition-colors hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LocaleToggle next={locale === "en" ? "hi" : "en"} label={locale === "en" ? "Hinglish" : "English"} />
          <Link href="/account" className="hidden min-h-11 items-center whitespace-nowrap px-2.5 text-[13px] font-bold uppercase tracking-[0.09em] underline-offset-[10px] hover:underline min-[1340px]:inline-flex" data-testid="nav-account">
            {t.nav.account}
          </Link>
          {!only && (
            <Link href="/visit" className="ts-btn ts-btn-ghost hidden whitespace-nowrap text-[13px] font-bold uppercase tracking-[0.08em] md:inline-flex">
              {t.nav.visit}
            </Link>
          )}
          <Link href="/book" className="ts-btn ts-btn-primary hidden whitespace-nowrap text-[13px] font-bold uppercase tracking-[0.08em] sm:inline-flex">
            {t.nav.book}
          </Link>
          <details className="relative min-[1340px]:hidden">
            <summary className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-md border border-line px-3 text-sm">
              {t.nav.menu}
            </summary>
            <nav aria-label="Mobile" className="ts-card absolute right-0 mt-2 flex max-h-[75vh] w-64 flex-col overflow-y-auto p-2 shadow-2xl">
              {[...(only ? [{ href: "/book", label: t.nav.book }] : [{ href: "/", label: t.nav.home }]), ...links, ...more].map((l) => (
                <Link key={l.href} href={l.href} className="flex min-h-11 items-center rounded-lg px-3 hover:bg-raised">
                  {l.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
