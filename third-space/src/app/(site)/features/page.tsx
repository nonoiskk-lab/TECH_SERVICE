import type { Metadata } from "next";
import Link from "next/link";
import { getDict } from "@/lib/locale";
import { flowEnv } from "@/lib/flow-env";
import { PageHeader, Section } from "@/components/ui";
import { CalendarIcon, ClockIcon, LockIcon, ShieldIcon, UserIcon, WalletIcon } from "@/components/icons";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.featuresPage.metaTitle, description: t.featuresPage.metaDescription, alternates: { canonical: "/features" } };
}

/**
 * Features: what you get when you book. Every line is the same copy the home page uses (home2.feats, the booking steps and the trust list),
 * so nothing is claimed here that the booking system does not do. Layout follows the section grammar: header, feature cards, steps, trust, call to action.
 */
export default async function FeaturesPage() {
  const { t } = await getDict();
  const h = t.home2;
  const { advancePercent } = flowEnv();
  const icons = [CalendarIcon, LockIcon, ClockIcon, UserIcon, WalletIcon, ShieldIcon];
  const feats = h.feats.map((f) => ({ ...f, d: f.d.replace("{payments}", advancePercent > 0 ? h.payOnline : h.payVenue) }));
  const steps = advancePercent > 0 ? t.home.steps : t.home.steps.map((s, i) => (i === 2 ? t.home.stepVenue : s));
  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.featTitle} intro={h.featIntro} />

      <Section>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" data-testid="features-grid">
          {feats.map((f, i) => {
            const Icon = icons[i];
            return (
              <div key={f.t} className="ts-card flex flex-col gap-4 p-6">
                <span className="ts-icon">
                  <Icon className="h-6 w-6" />
                </span>
                <span>
                  <h2 className="font-sans text-xl font-bold tracking-tight">{f.t}</h2>
                  <p className="mt-2 text-muted">{f.d}</p>
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      <Section eyebrow={t.home.eyebrowProcess} title={`${t.home.stepsAccent} ${t.home.stepsRest}`} id="steps" className="ts-band-light">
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

      <Section title={t.featuresPage.trustTitle} id="trust">
        <ul className="grid gap-3 sm:grid-cols-2" data-testid="features-trust">
          {h.trust.map((line) => (
            <li key={line} className="ts-card flex items-center gap-3 p-5">
              <span className="ts-menu-icon" aria-hidden="true">
                <ShieldIcon className="h-5 w-5" />
              </span>
              <span className="text-base font-medium">{line}</span>
            </li>
          ))}
        </ul>
      </Section>

      <section className="ts-band-lavender ts-section">
        <div className="mx-auto max-w-[var(--ts-maxw)] px-4">
          <h2 className="max-w-3xl">{t.featuresPage.ctaTitle}</h2>
          <p className="mt-3 max-w-2xl text-lg text-muted">{t.featuresPage.ctaText}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/pricing" className="ts-btn ts-btn-primary ts-btn-lg">
              {h.pricingCta}
            </Link>
            <Link href="/visit" className="ts-btn ts-btn-ghost ts-btn-lg">
              {h.ctaVisit}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
