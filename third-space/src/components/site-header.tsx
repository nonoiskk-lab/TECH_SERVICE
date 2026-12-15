import Image from "next/image";
import Link from "next/link";
import type { Dict } from "@/i18n";
import type { Locale } from "@/config/site";
import { LocaleToggle, TrackedLink } from "./client-bits";
import { isBookingOnly } from "@/lib/site-mode";
import { DesktopNav, type NavEntry, type NavGroup } from "./nav-menu";

/**
 * The official THIRD SPACE logo (owner-supplied, traced to vector: public/brand/third-space-logo*.svg).
 * It already contains the name, so it is used on its own; the surrounding link carries the accessible name.
 * The logo is a black badge with orange artwork, so it reads on light and dark bands alike; "ink" and
 * "white" currently point at the same badge (both file names are kept for existing references).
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
  const h = t.home2;

  // Solutions: what THIRD SPACE does for you. Every line below comes from copy that already exists on the site (R3: nothing new is claimed).
  const solutions: NavGroup = {
    id: "solutions",
    label: t.nav.solutions,
    eyebrow: t.menus.solutionsLabel,
    items: [
      { href: "/private-theatre", title: t.nav.watch, desc: h.exp[0].text, icon: "theatre" },
      { href: "/podcast-studio", title: t.nav.create, desc: h.exp[1].text, icon: "podcast" },
      { href: "/creative-studio", title: t.nav.creative, desc: h.exp[2].text, icon: "creative" },
      { href: "/creator-plans", title: t.nav.plans, desc: t.pages.creatorIntro, icon: "plans" },
    ],
    feature: { eyebrow: t.nav.pricing, title: t.pricing.title, text: t.pricing.intro, href: "/pricing", cta: h.pricingCta },
  };
  // Resources: what we offer to help before and after a booking.
  const resources: NavGroup = {
    id: "resources",
    label: t.nav.resources,
    eyebrow: t.menus.resourcesLabel,
    items: [
      { href: "/gallery", title: t.nav.gallery, desc: t.pages.galleryIntro, icon: "gallery" },
      { href: "/faqs", title: t.nav.faqs, desc: t.menus.resources.faqs, icon: "faqs" },
      { href: "/policies", title: t.nav.policies, desc: t.menus.resources.policies, icon: "policies" },
      { href: "/cancellation-refund", title: t.nav.refunds, desc: t.menus.resources.refunds, icon: "refunds" },
      { href: "/my-booking", title: t.nav.myBooking, desc: t.menus.resources.myBooking, icon: "myBooking" },
      { href: "/contact", title: t.nav.contact, desc: t.menus.resources.contact, icon: "contact" },
    ],
    feature: { eyebrow: t.nav.visit, title: h.visitTitle, text: h.visitText, href: "/visit", cta: h.ctaVisit },
  };
  // Order the owner asked for: Solutions, Features, Resources, Pricing, About us, FAQs. The Book Now button (added 15 Dec 2026,
  // below) sits beside this bar, outside the <nav>, so it is never counted as one of these six entries.
  const entries: NavEntry[] = only
    ? []
    : [
        { kind: "group", ...solutions },
        { kind: "link", href: "/features", label: t.nav.features },
        { kind: "group", ...resources },
        { kind: "link", href: "/pricing", label: t.nav.pricing },
        { kind: "link", href: "/about", label: t.nav.aboutUs },
        { kind: "link", href: "/faqs", label: t.nav.faqs },
      ];
  const mobileGroups = only ? [] : [solutions, resources];
  const mobileLinks = only
    ? [
        { href: "/book", label: t.nav.book },
        { href: "/my-booking", label: t.nav.myBooking },
        { href: "/account", label: t.nav.account },
        { href: "/contact", label: t.nav.contact },
        { href: "/policies", label: t.nav.policies },
      ]
    : [
        { href: "/features", label: t.nav.features },
        { href: "/pricing", label: t.nav.pricing },
        { href: "/about", label: t.nav.aboutUs },
        { href: "/faqs", label: t.nav.faqs },
        { href: "/visit", label: t.nav.visit },
        { href: "/account", label: t.nav.account },
      ];
  const rowCls = "flex min-h-11 items-center rounded-lg px-3 hover:bg-raised";
  return (
    <header className="ts-topbar ts-topbar-light">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">
        {t.nav.skip}
      </a>
      <div className="relative mx-auto flex h-20 max-w-[1320px] items-center justify-between gap-3 px-4 lg:px-6">
        <Link href={only ? "/book" : "/"} aria-label="THIRD SPACE home" className="flex min-h-11 items-center">
          <Wordmark tone="ink" />
        </Link>
        {entries.length > 0 && <DesktopNav entries={entries} ariaLabel="Main" />}
        <div className="flex items-center gap-2">
          <LocaleToggle next={locale === "en" ? "hi" : "en"} label={locale === "en" ? "Hinglish" : "English"} />
          <Link href="/account" className="hidden min-h-11 items-center whitespace-nowrap px-3 text-[15px] font-medium underline-offset-[10px] hover:text-accent hover:underline lg:inline-flex" data-testid="nav-account">
            {t.nav.account}
          </Link>
          {/* Book Now: the one always-visible call to action, every page, every screen size above a phone (owner, 15 Dec 2026).
              It goes to /book, which lists every bookable package in one place. Phones rely on the sticky bar instead
              (bottom of the screen is easier to reach one-handed), so this is hidden below 640px and repeated at the
              top of the mobile menu for that same width range (640-1023px has no sticky bar and no desktop nav: this
              button is the only booking entry point there, which is why it is never hidden above 640px). In booking-only
              mode the whole site already is the booking flow (logo and menu already go to /book), so it stays off there. */}
          {!only && (
            <TrackedLink
              href="/book"
              event="book_now_click"
              props={{ placement: "header" }}
              className="ts-btn ts-btn-primary hidden min-h-11 whitespace-nowrap px-5 text-[15px] sm:inline-flex"
              data-testid="nav-book-now"
            >
              {t.nav.book}
            </TrackedLink>
          )}
          <details className="relative lg:hidden">
            <summary className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-line px-3 text-sm">
              {t.nav.menu}
            </summary>
            <nav aria-label="Mobile" className="ts-card absolute right-0 mt-2 flex max-h-[75vh] w-72 flex-col overflow-y-auto p-2 shadow-[var(--elev-2)]">
              {!only && (
                <TrackedLink
                  href="/book"
                  event="book_now_click"
                  props={{ placement: "header_mobile" }}
                  className="ts-btn ts-btn-primary mb-1 w-full whitespace-nowrap text-[15px]"
                  data-testid="nav-book-now-mobile"
                >
                  {t.nav.book}
                </TrackedLink>
              )}
              {!only && (
                <Link href="/" className={rowCls}>
                  {t.nav.home}
                </Link>
              )}
              {mobileGroups.map((g) => (
                <div key={g.id} className="mt-1 border-t border-line pt-2">
                  <p className="ts-eyebrow px-3 pb-1">{g.label}</p>
                  {g.items.map((it) => (
                    <Link key={it.href} href={it.href} className={rowCls}>
                      {it.title}
                    </Link>
                  ))}
                </div>
              ))}
              <div className={mobileGroups.length ? "mt-1 border-t border-line pt-2" : ""}>
                {mobileLinks.map((l) => (
                  <Link key={l.href} href={l.href} className={rowCls}>
                    {l.label}
                  </Link>
                ))}
              </div>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
