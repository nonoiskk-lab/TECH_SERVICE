import Link from "next/link";
import type { Dict } from "@/i18n";
import { telHref, type PublicBusiness } from "@/lib/business";
import { Wordmark } from "./site-header";
import { isBookingOnly } from "@/lib/site-mode";

const linkCls = "inline-flex min-h-11 min-w-11 items-center text-base text-muted transition-colors hover:text-accent";

/** White four-column footer: brand, explore, policies & guides, contact; legal row below. */
export function SiteFooter({ t, biz, gateOpen }: { t: Dict; biz: PublicBusiness; gateOpen: boolean }) {
  const tel = telHref(biz.phone);
  const only = isBookingOnly();
  const explore: [string, string][] = only ? [["/book", t.nav.book]] : [
    ["/private-theatre", t.nav.watch],
    ["/podcast-studio", t.nav.create],
    ["/creative-studio", t.nav.creative],
    ["/features", t.nav.features],
    ["/pricing", t.nav.pricing],
    ["/creator-plans", t.nav.plans],
    ["/gallery", t.nav.gallery],
    ["/visit", t.nav.visit],
    ["/book", t.nav.book],
  ];
  const guides: [string, string][] = only
    ? [
        ["/my-booking", t.nav.myBooking],
        ["/account", t.nav.account],
        ["/policies", t.nav.policies],
        ["/privacy", "Privacy"],
        ["/terms", "Terms"],
      ]
    : [
    ["/my-booking", t.nav.myBooking],
    ["/account", t.nav.account],
    ["/about", t.nav.aboutUs],
    ["/faqs", t.nav.faqs],
    ["/policies", t.nav.policies],
    ["/podcast-studio-in-dhanbad", t.seo.podcastTitle],
    ...(gateOpen ? ([["/private-theatre-in-dhanbad", t.seo.theatreTitle]] as [string, string][]) : []),
  ];
  return (
    <footer className="ts-band-night mt-0 pb-28 sm:pb-10" data-testid="site-footer">
      <div className="mx-auto grid max-w-[var(--ts-maxw)] gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div className="space-y-3">
          <Wordmark tone="white" size="h-24 w-24" />
          <p className="max-w-xs text-base text-muted">{t.footer.about}</p>
          <p className="text-xs uppercase tracking-[0.18em] text-faint">{t.pages.endorsement}</p>
        </div>
        <nav aria-label={t.footer.explore}>
          <h3 className="ts-footer-title">{t.footer.explore}</h3>
          <ul>
            {explore.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={linkCls}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t.footer.local}>
          <h3 className="ts-footer-title">{t.footer.local}</h3>
          <ul>
            {guides.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={linkCls}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h3 className="ts-footer-title">{t.nav.contact}</h3>
          <address className="space-y-2 text-base not-italic text-muted">
            <p>
              <span className="sr-only">{t.common.address}: </span>
              <span data-consistency="address">{biz.address}</span>
            </p>
            <p>
              <span className="text-faint">{t.common.hours_label}: </span>
              <span data-consistency="hours">{biz.hoursLabel}</span>
            </p>
            {tel && (
              <p>
                <span className="text-faint">{t.common.call}: </span>
                <a href={tel} className="inline-flex min-h-11 items-center text-accent hover:underline" data-consistency="phone">
                  {biz.phone}
                </a>
              </p>
            )}
            {biz.email && (
              <p>
                <span className="text-faint">{t.common.email}: </span>
                <a href={`mailto:${biz.email}`} className="inline-flex min-h-11 items-center break-all text-accent hover:underline" data-consistency="email">
                  {biz.email}
                </a>
              </p>
            )}
            <p>
              <Link href="/contact" className="ts-btn ts-btn-ghost mt-2">
                {t.nav.contact}
              </Link>
            </p>
          </address>
        </div>
      </div>
      <div className="mx-auto flex max-w-[var(--ts-maxw)] flex-wrap items-center justify-between gap-3 border-t border-line px-4 pt-6 text-xs text-faint">
        <span>
          © 2026 {t.footer.rights} · {t.pages.endorsement}
        </span>
        <span className="flex flex-wrap gap-4">
          <Link href="/terms" className="inline-flex min-h-11 min-w-11 items-center hover:text-accent">
            {t.nav.terms}
          </Link>
          <Link href="/privacy" className="inline-flex min-h-11 min-w-11 items-center hover:text-accent">
            {t.nav.privacy}
          </Link>
          <Link href="/cancellation-refund" className="inline-flex min-h-11 min-w-11 items-center hover:text-accent">
            {t.nav.refunds}
          </Link>
        </span>
      </div>
    </footer>
  );
}
