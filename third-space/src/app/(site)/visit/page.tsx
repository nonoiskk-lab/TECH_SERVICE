import type { Metadata } from "next";
import { getPackage } from "@/config/packages";
import { getDict } from "@/lib/locale";
import { bookingDates } from "@/lib/booking-dates";
import { flowEnv } from "@/lib/flow-env";
import { PageHeader, Section } from "@/components/ui";
import { PodcastScene } from "@/components/illustrations";
import { MapEmbed } from "@/components/site-sections";
import { publicBusiness } from "@/lib/business";
import { BookingFlow } from "@/components/booking-flow";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.visit.metaTitle, description: t.visit.metaDescription, alternates: { canonical: "/visit" } };
}

export default async function VisitPage() {
  const { t, locale } = await getDict();
  const tour = getPackage("visit-tour")!;
  const biz = publicBusiness(locale);
  return (
    <>
      <PageHeader title={t.visit.title} intro={t.visit.intro} art={<PodcastScene className="h-full w-full" />} />
      <Section>
        <BookingFlow t={t} locale={locale} mode="visit" packages={[tour]} {...bookingDates()} {...flowEnv()} />
      </Section>
      <Section title={t.pages.locationTitle} id="find-us" className="ts-band-light">
        <div className="grid items-start gap-8 md:grid-cols-2" data-testid="visit-location">
          <div className="space-y-3">
            <p>
              <span className="text-faint">{t.common.address}: </span>
              <span data-consistency="address">{biz.address}</span>
            </p>
            <p className="text-muted">
              {t.common.hours_label}: <span data-consistency="hours">{biz.hoursLabel}</span>
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <a href={biz.mapUrl} target="_blank" rel="noopener noreferrer" className="ts-btn ts-btn-ghost">
                {t.common.openMap}
              </a>
              <a href={biz.directionsUrl} target="_blank" rel="noopener noreferrer" className="ts-btn ts-btn-primary" data-testid="directions">
                {t.common.directions}
              </a>
            </div>
          </div>
          <MapEmbed src={biz.mapEmbed} title={t.pages.locationTitle} />
        </div>
      </Section>
    </>
  );
}
