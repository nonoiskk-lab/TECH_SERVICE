import type { Metadata } from "next";
import Link from "next/link";
import { enquiryPurposes, isLegalGateOpen } from "@/config/site";
import { bookablePackages, fromPrice, getPackage } from "@/config/packages";
import Image from "next/image";
import { GALLERY_SHOTS, SERVICE_PHOTOS } from "@/config/images";
import { HeroMedia } from "@/components/hero-media";
import { ModeServices, type ServiceItem } from "@/components/mode-services";
import { durationText, priceLabel } from "@/lib/session";
import { PriceList } from "@/components/price-list";
import { getDict } from "@/lib/locale";
import { faqItems } from "@/lib/faq";
import { formatINR } from "@/lib/pricing";
import { tl } from "@/i18n";
import { Container, Faq, Section, StatBlock } from "@/components/ui";
import { JsonLd, faqLd } from "@/components/json-ld";
import { CalendarIcon, CameraIcon, ClockIcon, LockIcon, MicIcon, ScreenIcon, ShieldIcon, UserIcon, WalletIcon } from "@/components/icons";
import { CreatorScene, PodcastScene, RoomScene } from "@/components/illustrations";
import { flowEnv } from "@/lib/flow-env";
import { publicBusiness } from "@/lib/business";
import { ensureCatalog } from "@/server/catalog";
import { galleryImages, testimonials } from "@/server/content";
import { GalleryGrid, GalleryShowcase, MapEmbed, Testimonials } from "@/components/site-sections";
import { EnquiryForm } from "@/components/enquiry-form";

/**
 * Home, laid out on the reference structure (docs/audit DOCUMENT 03 → 10):
 * split hero → trust row → proof → dark/light split feature rows → dark feature-card band →
 * packages → steps → gold statement band → prices → gallery → "see it first" split form → location → open FAQ.
 */
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  await ensureCatalog();
  const { t, locale } = await getDict();
  const h = t.home2;
  const gateOpen = isLegalGateOpen();
  const { advancePercent } = flowEnv();
  const faqs = faqItems(t, locale, advancePercent);
  const steps = advancePercent > 0 ? t.home.steps : t.home.steps.map((s, i) => (i === 2 ? t.home.stepVenue : s));
  const from = formatINR(fromPrice(gateOpen));
  const biz = publicBusiness(locale);
  const bookable = bookablePackages(gateOpen);
  const [photos, reviews] = await Promise.all([galleryImages(6), testimonials(6)]);
  // Mode Tabs and Service Cards: Theatre (ember), Podcast (amber), Studio (teal).
  const serviceItems: ServiceItem[] = (
    [
      ["theatre-classic", "theatre"],
      ["podcast", "podcast"],
      ["creator-shoot", "studio"],
    ] as const
  )
    .map(([id, mode]): ServiceItem | null => {
      const p = getPackage(id);
      if (!p) return null;
      return {
        id,
        mode,
        name: tl(p.name, locale),
        meta: `${p.pricing.kind === "fixed" ? durationText(p.durationMinutes) : t.book.timeAuto} · ${t.common.upTo} ${p.capacity} ${t.common.guests}`,
        price: priceLabel(p, formatINR, t.common.free),
        summary: tl(p.summary, locale),
        href: `/book?package=${id}`,
        detailHref: mode === "theatre" ? "/private-theatre" : mode === "podcast" ? "/podcast-studio" : "/creative-studio",
        soon: !bookable.some((b) => b.id === id),
      };
    })
    .filter((x): x is ServiceItem => x !== null);
  const plan = getPackage("creator-plan");
  const featIcons = [CalendarIcon, LockIcon, ClockIcon, UserIcon, WalletIcon, ShieldIcon];
  const feats = h.feats.map((f) => ({ ...f, d: f.d.replace("{payments}", advancePercent > 0 ? h.payOnline : h.payVenue) }));
  const purposes = enquiryPurposes.filter((p) => !p.gated || gateOpen).map((p) => ({ id: p.id, label: tl(p.label, locale) }));

  return (
    <>
      {/* 1. Hero (Phase 2, podyx family): light canvas, dark headline with tight tracking, one indigo CTA, the room picture in a rounded hairline frame. No floating shapes. */}
      <section className="ts-band-soft relative overflow-hidden" data-testid="hero">
        <Container className="relative grid items-center gap-10 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1fr_1.05fr] lg:pb-24 lg:pt-16">
          <div>
            {/* min-h reserves the lines the display font needs on phones, so the headline does not push the page down when the font swaps in (CLS). */}
            <h1 className="min-h-[7.5rem] text-[clamp(2.5rem,5.6vw,4.75rem)] leading-[1.04] tracking-[-0.035em] sm:min-h-0">
              {`${t.home.heroAccent} ${t.home.heroRest}`
                .split(/(?<=\.)\s+/)
                .map((line, i, all) => (
                  <span key={line} className="block">
                    {i === all.length - 1 ? <span className="ts-mark">{line}</span> : `${line} `}
                  </span>
                ))}
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-[1.6] text-text sm:text-xl">{t.home.heroLine}</p>
            <p className="mt-3 text-xs uppercase tracking-[0.2em] text-faint" data-testid="endorsement">
              {t.pages.endorsement}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/book" className="ts-btn ts-btn-primary ts-btn-lg" data-testid="hero-book">
                {t.home.heroCtaBook} · {t.common.from} {from}
              </Link>
              <Link href="/visit" className="ts-btn ts-btn-ghost ts-btn-lg">
                {h.ctaVisit}
              </Link>
            </div>
          </div>
          <HeroMedia labels={{ theatre: t.home.modeTheatre, podcast: t.home.modePodcast, studio: t.home.modeStudio }} />
        </Container>
      </section>

      {/* 2. Trust row (the reference's logo strip); factual promises only. */}
      <section className="ts-section bg-bg" data-testid="choose-space" aria-labelledby="choose-space-title">
        <Container>
          <h2 id="choose-space-title" className="mb-5">
            {t.home.chooseSpace}
          </h2>
          <ModeServices
            items={serviceItems}
            labels={{ title: t.home.chooseSpace, all: t.home.modeAll, theatre: t.home.modeTheatre, podcast: t.home.modePodcast, studio: t.home.modeStudio, book: t.home.serviceBook, learn: t.common.learnMore, soon: t.home.serviceSoon }}
          />
          {plan && bookable.some((b) => b.id === plan.id) && (
            <div className="ts-card ts-glow mt-6 flex flex-wrap items-center justify-between gap-4 border-brand p-6" data-testid="plan-banner" style={{ boxShadow: "var(--ts-glow-primary)" }}>
              <div>
                <p className="t-overline text-accent">{t.home.planBannerTitle}</p>
                <p className="t-h2 mt-1">{tl(plan.summary, locale)}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="t-price">{priceLabel(plan, formatINR, t.common.free)}</span>
                <Link href="/creator-plans" className="ts-btn ts-btn-primary">
                  {t.home.planBannerCta}
                </Link>
              </div>
            </div>
          )}
        </Container>
      </section>
      <div className="border-y border-line bg-card">
        <Container>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-4 py-8 text-base text-muted lg:grid-cols-4" data-testid="trust-strip">
            {h.trust.map((x, i) => {
              const Icon = [ShieldIcon, CalendarIcon, ClockIcon, UserIcon][i] ?? ShieldIcon;
              return (
                <li key={x} className="flex items-center gap-3">
                  <Icon className="h-6 w-6 shrink-0 text-accent" />
                  {x}
                </li>
              );
            })}
          </ul>
        </Container>
      </div>

      {/* 2b. Stat blocks: oversized figures read from the catalogue and settings (never typed in); the advance one only shows when an advance is taken online. */}
      <section className="py-6 sm:py-12" data-testid="stats" aria-label={h.stats[0]}>
        <Container>
          <div className="grid grid-cols-3 gap-4 sm:gap-8">
            <StatBlock figure={from} label={h.stats[0]} />
            <StatBlock figure={String(bookable.length)} label={h.stats[1]} />
            {advancePercent > 0 && <StatBlock figure={`${advancePercent}%`} label={h.stats[2]} />}
          </div>
        </Container>
      </section>

      {/* 3. Social proof right after the hero, only when real reviews exist. */}
      {reviews.length > 0 && (
        <section className="ts-band-light ts-section" id="testimonials">
          <Container>
            <h2 className="mb-10">{t.pages.testimonialsTitle}</h2>
            <Testimonials items={reviews} />
          </Container>
        </section>
      )}

      {/* 4. Experience rows: illustration + dark panel, alternating sides (the reference's split feature rows). */}
      <div id="picker">
        {[
          { id: "watch", n: h.exp[0].n, title: h.exp[0].title, text: gateOpen ? h.exp[0].text : t.home.pickWatchClosed, href: "/private-theatre", Art: RoomScene, Icon: ScreenIcon, soon: !gateOpen, photo: SERVICE_PHOTOS.theatre.photo ? SERVICE_PHOTOS.theatre : null },
          { id: "create", n: h.exp[1].n, title: h.exp[1].title, text: h.exp[1].text, href: "/podcast-studio", Art: PodcastScene, Icon: MicIcon, soon: false, photo: SERVICE_PHOTOS.podcast.photo ? SERVICE_PHOTOS.podcast : null },
          { id: "creative", n: h.exp[2].n, title: h.exp[2].title, text: h.exp[2].text, href: "/creative-studio", Art: CreatorScene, Icon: CameraIcon, soon: false, photo: SERVICE_PHOTOS.studio.photo ? SERVICE_PHOTOS.studio : null },
        ].map((x, i) => (
          <section key={x.id} className="hidden md:grid md:grid-cols-2" data-testid={`pick-${x.id}`}>
            {x.photo ? (
              <div className={`relative min-h-[280px] overflow-hidden md:min-h-[460px] ${i % 2 === 1 ? "md:order-2" : ""}`} data-testid={`pick-${x.id}-photo`}>
                <Image src={x.photo.photo!.src} alt={x.photo.photo!.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: x.photo.focus }} />
              </div>
            ) : (
              <div aria-hidden="true" className={`min-h-[280px] overflow-hidden md:min-h-[460px] ${i % 2 === 1 ? "md:order-2" : ""}`}>
                <x.Art className="h-full w-full object-cover" />
              </div>
            )}
            <div className="ts-band-light relative flex flex-col justify-center gap-5 px-6 py-14 sm:px-12 lg:px-20">
              <span className="ts-icon">
                <x.Icon className="h-7 w-7" />
              </span>
              <p className="ts-eyebrow">
                Experience {x.n}
                {x.soon && <span className="ml-2 rounded-md border border-line px-2 py-0.5 normal-case tracking-normal">{t.common.comingSoon}</span>}
              </p>
              <h2>{x.title}</h2>
              <p className="max-w-md text-lg text-muted">{x.text}</p>
              <div>
                <Link href={x.href} className="ts-btn ts-btn-primary ts-btn-lg">
                  {t.common.learnMore}
                </Link>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* 5. Features on the cool-white band: left-aligned title, three columns of white cards with icon discs. */}
      <Section eyebrow={h.eyebrow} title={h.featTitle} intro={h.featIntro} id="features" className="ts-band-light">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" data-testid="features">
          {feats.map((f, i) => {
            const Icon = featIcons[i];
            return (
              <div key={f.t} className="ts-card flex flex-col gap-4 p-6">
                <span className="ts-icon">
                  <Icon className="h-6 w-6" />
                </span>
                <span>
                  <h3>{f.t}</h3>
                  <p className="mt-2 text-muted">{f.d}</p>
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-12">
          <Link href="/book" className="ts-btn ts-btn-primary ts-btn-lg">
            {t.nav.book}
          </Link>
        </div>
      </Section>

      {/* 7. How booking works: four centred step cards. */}
      <Section eyebrow={t.home.eyebrowProcess} title={`${t.home.stepsAccent} ${t.home.stepsRest}`} id="steps">
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.t} className="ts-card p-7 text-center">
              <span className="ts-num">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-4 font-sans text-lg font-bold">{s.t}</h3>
              <p className="mt-2 text-base text-muted">{s.d}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* 8. Statement band (custom-offer block): lavender, one large sentence and one CTA. No shapes. */}
      <section className="ts-band-lavender ts-section relative overflow-hidden" data-testid="statement-band">
        <Container className="relative">
          <p className="max-w-4xl text-[length:var(--fs-title)] leading-[1.12] tracking-[-0.025em]" style={{ fontFamily: "var(--font-heading)", fontWeight: 800 }}>
            {h.bandFrom.replace("{price}", from)}. <span>{h.bandLine}.</span>
          </p>
          <Link href="/book" className="ts-btn ts-btn-primary ts-btn-lg mt-8">
            {t.nav.book}
          </Link>
        </Container>
      </section>

      {/* 9. Full price list. */}
      <Section eyebrow={t.home.eyebrowPrices} title={`${t.home.pricesAccent} ${t.home.pricesRest}`} id="prices">
        <PriceList pkgs={bookable} t={t} locale={locale} />
        <div className="mt-8 text-center">
          <Link href="/pricing" className="ts-btn ts-btn-dark ts-btn-lg">
            {h.pricingCta}
          </Link>
        </div>
      </Section>

      {/* 10. Gallery. */}
      <Section title={t.pages.galleryHome} id="gallery" className="ts-band-light">
        <GalleryShowcase t={t} compact />
        <GalleryGrid images={photos} limit={6} />
        <div className="mt-8 text-center">
          <Link href="/gallery" className="ts-btn ts-btn-dark">
            {t.nav.gallery}
          </Link>
        </div>
      </Section>

      {/* 11. "See it first" split: illustration left, dark form panel right (real enquiry form). */}
      <section className="grid md:grid-cols-2" id="visit">
        <div className="relative min-h-[280px] overflow-hidden md:min-h-[520px]">
          <Image src={GALLERY_SHOTS[2].photo.src} alt={GALLERY_SHOTS[2].photo.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
        </div>
        <div className="ts-band-light flex flex-col justify-center gap-4 px-6 py-14 sm:px-12 lg:px-20">
          <h2>{h.visitTitle}</h2>
          <p className="text-muted">{h.visitText}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/visit" className="ts-btn ts-btn-primary">
              {h.ctaVisit}
            </Link>
          </div>
          <div className="mt-2">
            <EnquiryForm t={t} purposes={purposes} />
          </div>
        </div>
      </section>

      {/* 12. Location. */}
      <Section title={t.pages.locationTitle} id="location">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="ts-card space-y-3 p-7">
            <p className="text-muted">
              {t.common.address}: <span data-consistency="address">{biz.address}</span>
            </p>
            <p className="text-muted">
              {t.common.hours_label}: <span data-consistency="hours">{biz.hoursLabel}</span>
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <a href={biz.mapUrl} target="_blank" rel="noopener noreferrer" className="ts-btn ts-btn-ghost">
                {t.common.openMap}
              </a>
              <a href={biz.directionsUrl} target="_blank" rel="noopener noreferrer" className="ts-btn ts-btn-ghost" data-testid="directions">
                {t.common.directions}
              </a>
              <Link href="/contact" className="ts-btn ts-btn-dark">
                {t.nav.contact}
              </Link>
            </div>
          </div>
          <MapEmbed src={biz.mapEmbed} title={t.pages.locationTitle} />
        </div>
      </Section>

      {/* 13. FAQ as an open question list, plus a price card. */}
      <section className="ts-section border-t border-line" id="faq">
        <Container>
          <h2 className="mb-10">
            {t.home.faqAccent} {t.home.faqRest}
          </h2>
          <div className="grid gap-10 lg:grid-cols-[2fr_1fr]">
            <Faq items={faqs} />
            <div className="ts-card h-fit p-7 lg:sticky lg:top-28">
              <p className="text-sm text-muted">{t.common.from}</p>
              <p className="text-[length:var(--fs-title)] text-accent" style={{ fontFamily: "var(--font-heading)", fontWeight: 800 }}>
                {from}
              </p>
              <p className="mt-2 text-sm text-faint">{tl({ en: "Before GST. Exact price shown before you pay.", hi: "GST se pehle. Payment se pehle exact price dikhega." }, locale)}</p>
              <Link href="/book" className="ts-btn ts-btn-primary mt-5 w-full">
                {t.nav.book}
              </Link>
            </div>
          </div>
        </Container>
      </section>
      <JsonLd data={faqLd(faqs)} />
    </>
  );
}
