import type { Metadata } from "next";
import Link from "next/link";
import { booking, hours, sessionRules } from "@/config/site";
import { ensureCatalog } from "@/server/catalog";
import { getDict } from "@/lib/locale";
import { faqItems } from "@/lib/faq";
import { flowEnv } from "@/lib/flow-env";
import { formatINR } from "@/lib/pricing";
import { CtaBand, Faq, PageHeader, Section } from "@/components/ui";
import { CalendarIcon, ClockIcon, LockIcon, ShieldIcon, UserIcon, WalletIcon } from "@/components/icons";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.featuresPage.metaTitle, description: t.featuresPage.metaDescription, alternates: { canonical: "/features" } };
}

/**
 * Features (podyx-family page grammar): header, six numbered jump chips, one section per feature with three detail cards,
 * how a booking works, FAQ, closing call to action. Every sentence comes from `featuresPage` in the i18n files, and every number in it
 * (hold minutes, setup, gap, GST, minimum charge, advance) is read from the real settings here, so the page cannot drift from the booking system.
 */
export default async function FeaturesPage() {
  await ensureCatalog();
  const { t, locale } = await getDict();
  const h = t.home2;
  const F = t.featuresPage;
  const P = t.pricing;
  const { advancePercent, gateway, upi, catalog } = flowEnv();
  const tokens: Record<string, string> = {
    hold: String(catalog.holdMinutes),
    setup: String(sessionRules.setupMinutes),
    gap: String(hours.bufferMinutes),
    payLine: gateway ? h.payOnline : upi ? h.payOnlineUpi : h.payVenue,
    advanceNote: advancePercent > 0 ? P.noteAdvance.replace("{pct}", String(advancePercent)) : P.noteVenue,
    minNote: P.noteMin.replace("{min}", formatINR(sessionRules.minimumCharge)),
    taxNote: P.noteTax.replace("{pct}", String(booking.taxPercent)),
  };
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => tokens[k] ?? m);
  const ctas: Record<string, { href: string; label: string }> = {
    prices: { href: "/pricing", label: h.pricingCta },
    myBooking: { href: "/my-booking", label: t.nav.myBooking },
    refunds: { href: "/cancellation-refund", label: t.nav.refunds },
    policies: { href: "/policies", label: t.nav.policies },
  };
  const icons = [CalendarIcon, LockIcon, ClockIcon, UserIcon, WalletIcon, ShieldIcon];
  const steps = advancePercent > 0 ? t.home.steps : t.home.steps.map((s, i) => (i === 2 ? t.home.stepVenue : s));
  const faqs = faqItems(t, locale, advancePercent);

  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.featTitle} intro={h.featIntro} />

      <nav aria-label={F.jumpLabel} className="border-b border-line bg-card" data-testid="feature-jump">
        <div className="mx-auto flex max-w-[var(--ts-maxw)] gap-3 overflow-x-auto px-4 py-5 sm:flex-wrap sm:overflow-visible">
          {F.sections.map((s, i) => (
            <a key={s.chip} href={`#feature-${i + 1}`} className="ts-chip-link">
              <span className="ts-chip-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              {s.chip}
            </a>
          ))}
        </div>
      </nav>

      {F.sections.map((s, i) => {
        const Icon = icons[i];
        const cta = "cta" in s && s.cta ? ctas[s.cta] : undefined;
        return (
          <section key={s.title} id={`feature-${i + 1}`} aria-labelledby={`feature-${i + 1}-h`} className={`ts-feature ts-section ${i % 2 === 1 ? "ts-band-light" : ""}`} data-testid="feature-section">
            <div className="mx-auto grid max-w-[var(--ts-maxw)] gap-10 px-4 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
              <div>
                <div>
                  <span className="ts-icon">
                    <Icon className="h-6 w-6" />
                  </span>
                </div>
                <p className="ts-eyebrow mb-3 mt-5">{String(i + 1).padStart(2, "0")} · {s.chip}</p>
                <h2 id={`feature-${i + 1}-h`}>{s.title}</h2>
                <p className="mt-4 text-lg text-muted">{fill(s.lead)}</p>
                {cta && (
                  <Link href={cta.href} className="ts-btn ts-btn-ghost mt-6">
                    {cta.label}
                  </Link>
                )}
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-1">
                {s.items.map((it) => (
                  <li key={it.t} className="ts-card p-6" data-testid="feature-card">
                    <h3 className="font-sans text-lg font-bold tracking-tight">{it.t}</h3>
                    <p className="mt-2 text-muted">{fill(it.d)}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}

      <Section eyebrow={t.home.eyebrowProcess} title={F.stepsTitle} id="steps">
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.t} className="ts-card p-7">
              <span className="ts-num">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-4 font-sans text-lg font-bold">{s.t}</h3>
              <p className="mt-2 text-base text-muted">{s.d}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={F.faqTitle} id="faq" className="ts-band-light">
        <Faq items={faqs} />
      </Section>

      <CtaBand title={F.ctaTitle} text={F.ctaText} primary={{ href: "/pricing", label: h.pricingCta }} secondary={{ href: "/visit", label: h.ctaVisit }} />
    </>
  );
}
