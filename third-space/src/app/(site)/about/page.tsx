import type { Metadata } from "next";
import Link from "next/link";
import { isLegalGateOpen } from "@/config/site";
import { bookablePackages, fromPrice } from "@/config/packages";
import { getDict } from "@/lib/locale";
import { publicBusiness } from "@/lib/business";
import { flowEnv } from "@/lib/flow-env";
import { formatINR } from "@/lib/pricing";
import { ensureCatalog } from "@/server/catalog";
import { CtaBand, PageHeader, Section, StatBlock, Container } from "@/components/ui";
import { MicIcon, ScreenIcon, CameraIcon, ShieldIcon, LockIcon, CalendarIcon, ChatIcon } from "@/components/icons";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: `${t.pages.aboutTitle} | THIRD SPACE`, description: t.pages.aboutMeta, alternates: { canonical: "/about" } };
}

/**
 * About (podyx-family grammar): header, who we are, the three spaces, figures read from the catalogue, what to expect, closing call to action.
 * No team names, timeline or founder note yet: none is in the owner's material (TODO(owner), see docs/PROGRESS.md).
 */
export default async function AboutPage() {
  await ensureCatalog();
  const { t, locale } = await getDict();
  const biz = publicBusiness(locale);
  const h = t.home2;
  const A = t.aboutPage;
  const gateOpen = isLegalGateOpen();
  const { advancePercent } = flowEnv();
  const bookable = bookablePackages(gateOpen);
  const spaces = [
    { href: "/private-theatre", Icon: ScreenIcon },
    { href: "/podcast-studio", Icon: MicIcon },
    { href: "/creative-studio", Icon: CameraIcon },
  ];
  const expectIcons = [LockIcon, ShieldIcon, CalendarIcon, ChatIcon];
  return (
    <>
      <PageHeader eyebrow={t.pages.endorsement} title={t.pages.aboutTitle} intro={t.pages.positioning} />

      <Section eyebrow={A.storyTitle} id="story">
        <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
          <div className="space-y-5 text-lg text-muted">
            {t.pages.aboutBody.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="font-heading text-3xl font-bold leading-tight tracking-tight text-text">
              {t.home.heroAccent} {t.home.heroRest}
            </p>
          </div>
          <div className="ts-card h-fit space-y-3 p-6 text-sm">
            <p>{t.pages.aboutVisit}</p>
            <p className="text-muted">
              {t.common.address}: <span data-consistency="address">{biz.address}</span>
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href="/visit" className="ts-btn ts-btn-ghost">
                {h.ctaVisit}
              </Link>
              <Link href="/contact" className="ts-btn ts-btn-ghost">
                {t.nav.contact}
              </Link>
            </div>
          </div>
        </div>
      </Section>

      <Section eyebrow={h.expIntro} title={A.whatTitle} id="spaces" className="ts-band-light">
        <ul className="grid gap-5 md:grid-cols-3" data-testid="about-spaces">
          {h.exp.map((e, i) => {
            const { href, Icon } = spaces[i];
            return (
              <li key={e.title} className="ts-card flex flex-col gap-4 p-6">
                <span className="ts-icon">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="font-sans text-xl font-bold tracking-tight">{e.title}</h3>
                <p className="text-muted">{e.text}</p>
                <Link href={href} className="ts-btn ts-btn-text mt-auto self-start">
                  {e.title} →
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>

      <section className="ts-section-tight" data-testid="stats" aria-label={h.stats[0]}>
        <Container>
          <div className="grid grid-cols-3 gap-4 sm:gap-8">
            <StatBlock figure={formatINR(fromPrice(gateOpen))} label={h.stats[0]} />
            <StatBlock figure={String(bookable.length)} label={h.stats[1]} />
            {advancePercent > 0 && <StatBlock figure={`${advancePercent}%`} label={h.stats[2]} />}
          </div>
        </Container>
      </section>

      <Section title={A.expectTitle} id="expect" className="ts-band-light">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4" data-testid="about-expect">
          {A.expect.map((e, i) => {
            const Icon = expectIcons[i];
            return (
              <li key={e.t} className="ts-card p-6">
                <span className="ts-menu-icon" aria-hidden="true">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-sans text-lg font-bold tracking-tight">{e.t}</h3>
                <p className="mt-2 text-muted">{e.d}</p>
              </li>
            );
          })}
        </ul>
      </Section>

      <CtaBand title={h.visitTitle} text={h.visitText} primary={{ href: "/visit", label: h.ctaVisit }} secondary={{ href: "/pricing", label: h.pricingCta }} />
    </>
  );
}
