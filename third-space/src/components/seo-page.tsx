import type { Dict } from "@/i18n";
import { tl } from "@/i18n";
import type { Locale, Package } from "@/config/site";
import { formatINR } from "@/lib/pricing";
import { priceLabel } from "@/lib/session";
import { CtaBand, Faq, HowItWorks, PageHeader, Section, durationLabel } from "./ui";
import type { Photo } from "@/config/images";
import { PhotoBand } from "./photo-band";
import { JsonLd, faqLd } from "./json-ld";

export function SeoPage({
  t,
  locale,
  title,
  intro,
  copy,
  pkgs,
  ctaHref,
  hoursLabel,
  photo,
}: {
  t: Dict;
  locale: Locale;
  title: string;
  intro: string;
  copy: { sections: { h: string; p: string[] }[]; faq: { q: string; a: string }[] };
  pkgs: Package[];
  ctaHref: string;
  hoursLabel: string;
  photo?: Photo | null;
}) {
  return (
    <>
      <PageHeader title={title} intro={intro} />
      {photo && (
        <Section className="!pb-0">
          <PhotoBand photo={photo} testId="seo-photo" />
        </Section>
      )}
      <Section>
        <div className="ts-card overflow-x-auto p-5">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="text-faint">
              <tr>
                <th className="py-2 pr-4 font-semibold">{t.book.stepPackage}</th>
                <th className="py-2 pr-4 font-semibold">{t.common.hours}</th>
                <th className="py-2 pr-4 font-semibold">{t.common.guests}</th>
                <th className="py-2 font-semibold">₹</th>
              </tr>
            </thead>
            <tbody>
              {pkgs.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="py-2 pr-4">{tl(p.name, locale)}</td>
                  <td className="py-2 pr-4">{p.pricing.kind === "fixed" ? durationLabel(p.durationMinutes, t) : t.book.timeAuto}</td>
                  <td className="py-2 pr-4">
                    {t.common.upTo} {p.capacity}
                  </td>
                  <td className="py-2 font-semibold text-accent">{priceLabel(p, formatINR, t.common.free)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-faint">
            {t.common.hours_label}: <span data-consistency="hours">{hoursLabel}</span>
          </p>
        </div>
      </Section>
      {copy.sections.map((s, i) => (
        <Section key={s.h} title={s.h} className={i % 2 === 0 ? "ts-band-light" : ""}>
          <div className="ts-prose max-w-3xl text-muted">
            {s.p.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Section>
      ))}
      <Section title={t.home.stepsTitle} className={copy.sections.length % 2 === 0 ? "ts-band-light" : ""}>
        <HowItWorks t={t} />
      </Section>
      <Section className={copy.sections.length % 2 === 0 ? "" : "ts-band-light"}>
        <Faq items={copy.faq} title={t.home.faqTitle} />
        <JsonLd data={faqLd(copy.faq)} />
      </Section>
      <CtaBand title={t.pricing.ctaTitle} text={t.pricing.ctaText} primary={{ href: ctaHref, label: t.nav.book }} secondary={{ href: "/pricing", label: t.home2.pricingCta }} />
    </>
  );
}
