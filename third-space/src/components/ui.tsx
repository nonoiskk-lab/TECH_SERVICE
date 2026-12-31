import Link from "next/link";
import type { Dict } from "@/i18n";
import { tl } from "@/i18n";
import type { Locale, Package } from "@/config/site";
import { formatINR } from "@/lib/pricing";
import { durationText, hourlyRate, priceLabel } from "@/lib/session";

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[var(--ts-maxw)] px-4 ${className}`}>{children}</div>;
}

/** Two-tone heading: the accent part in gold, the rest in near-black. */
export function TwoTone({ accent, rest }: { accent?: string; rest: string }) {
  return (
    <>
      {accent && <span className="text-accent">{accent} </span>}
      {rest}
    </>
  );
}

/** Gold sparkle ornament (decorative). */
export function Sparkle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M20 2c1.6 9.4 4.4 13.4 18 18-13.6 4.6-16.4 8.6-18 18-1.6-9.4-4.4-13.4-18-18C15.6 15.4 18.4 11.4 20 2z" fill="currentColor" />
    </svg>
  );
}

/**
 * Inner-page title banner (Phase 2, podyx family): light canvas with a hairline under it, a small eyebrow,
 * a large dark left-aligned title with tight tracking and a short intro. `art` is accepted for older callers and ignored.
 */
export function PageHeader({
  title,
  intro,
  eyebrow,
  accent,
}: {
  title: string;
  intro?: string;
  eyebrow?: string;
  accent?: string;
  art?: React.ReactNode;
}) {
  return (
    <div className="ts-band-soft border-b border-line">
      <Container className="py-12 sm:py-16">
        {eyebrow && <p className="ts-eyebrow mb-4">{eyebrow}</p>}
        <h1 className="max-w-4xl text-[length:var(--fs-display)] leading-[1.05] tracking-[-0.03em]">
          <TwoTone accent={accent} rest={title} />
        </h1>
        {intro && <p className="mt-5 max-w-2xl text-lg text-muted">{intro}</p>}
      </Container>
    </div>
  );
}

/** Stat block: an oversized figure and a small label. The figure must come from real data (catalogue or settings), never typed in. */
export function StatBlock({ figure, label }: { figure: string; label: string }) {
  return (
    <div className="ts-stat-block" data-testid="stat-block">
      <p className="ts-stat-figure">{figure}</p>
      <p className="ts-stat-label">{label}</p>
    </div>
  );
}

/** Skeleton loader block. Size it with a Tailwind height/width class; it only shimmers when motion is allowed. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`ts-skeleton ${className}`} aria-hidden="true" data-testid="skeleton" />;
}

/** Toast: the tone is carried by a text label as well as the stripe (never colour alone). Errors use role="alert", the rest role="status". */
export function Toast({ tone = "info", label, children }: { tone?: "info" | "success" | "error"; label: string; children: React.ReactNode }) {
  return (
    <div className="ts-toast" role={tone === "error" ? "alert" : "status"} data-tone={tone} data-testid="toast">
      <p>
        <strong>{label}</strong> {children}
      </p>
    </div>
  );
}

/** Phone-shaped frame around a screen (live preview or screenshot). */
export function DeviceFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ts-device" role="img" aria-label={label} data-testid="device-frame">
      <div>{children}</div>
    </div>
  );
}

/** Photo frame with a locked aspect ratio: the box is reserved before the picture loads, so the page does not shift. */
export function PhotoFrame({ ratio = "16x9", children, className = "" }: { ratio?: "16x9" | "4x3" | "1x1" | "3x4"; children: React.ReactNode; className?: string }) {
  return (
    <div className={`ts-media ts-ratio-${ratio} ${className}`} data-testid="photo-frame" data-ratio={ratio}>
      {children}
    </div>
  );
}

/** Sticky mobile action bar (phones only, above the safe area). Put the one primary action here. */
export function StickyActionBar({ children, isStatic = false }: { children: React.ReactNode; isStatic?: boolean }) {
  return (
    <div className="ts-actionbar" data-static={isStatic ? "true" : undefined} data-testid="action-bar">
      {children}
    </div>
  );
}

export function Section({
  title,
  accent,
  eyebrow,
  intro,
  children,
  id,
  className = "",
}: {
  title?: string;
  accent?: string;
  eyebrow?: string;
  intro?: string;
  children: React.ReactNode;
  id?: string;
  className?: string;
  /** Ignored: every section title is left-aligned (kept so older callers compile). */
  center?: boolean;
}) {
  return (
    <section id={id} className={`ts-section ${className}`} aria-labelledby={title && id ? `${id}-h` : undefined}>
      <Container>
        {(eyebrow || title) && (
          <div className="mb-10 max-w-3xl sm:mb-14">
            {eyebrow && <p className="ts-eyebrow mb-3">{eyebrow}</p>}
            {title && (
              <h2 id={id ? `${id}-h` : undefined}>
                <TwoTone accent={accent} rest={title} />
              </h2>
            )}
            {intro && <p className="mt-4 max-w-2xl text-lg text-muted">{intro}</p>}
          </div>
        )}
        {children}
      </Container>
    </section>
  );
}

export function durationLabel(minutes: number, t: Dict) {
  return minutes >= 60 ? `${minutes / 60} ${t.common.hours}` : `${minutes} ${t.common.minutes}`;
}

export function PackageCard({
  pkg,
  t,
  locale,
  bookable,
  bookHref,
}: {
  pkg: Package;
  t: Dict;
  locale: Locale;
  bookable: boolean;
  bookHref: string;
}) {
  return (
    <article className="ts-card flex flex-col border-t-[6px] border-t-[var(--ts-espresso)] p-6" data-testid={`package-${pkg.id}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-2xl">{tl(pkg.name, locale)}</h3>
        <p className="shrink-0 text-right">
          <span className="block text-2xl font-extrabold text-accent" data-testid="package-price">
            {priceLabel(pkg, formatINR, t.common.free)}
          </span>
          {hourlyRate(pkg) && pkg.pricing.kind !== "hourly" && (
            <span className="block text-xs text-faint">{t.common.thenRate.replace("{rate}", `${formatINR(hourlyRate(pkg)!)}${t.common.perHour}`)}</span>
          )}
          {pkg.pricing.kind === "hourly" && <span className="block text-xs text-faint">{t.common.perHourLong}</span>}
        </p>
      </div>
      <p className="mt-1 text-sm text-faint">
        {pkg.pricing.kind === "fixed" ? durationText(pkg.durationMinutes) : t.book.timeAuto} · {t.common.upTo} {pkg.capacity} {t.common.guests}
        {pkg.prepaidHours ? ` · ${pkg.prepaidHours} ${t.common.hours} prepaid` : ""}
      </p>
      {pkg.pricing.kind === "fixed" && pkg.pricing.baseGuests && pkg.pricing.extraGuestPrice ? (
        // So "Up to {capacity} guests" above never reads as contradicting the summary's "for {baseGuests} people".
        <p className="text-xs text-faint">
          {t.common.extraGuestNote
            .replace("{base}", `${pkg.pricing.baseGuests} ${t.common.guests}`)
            .replace("{rate}", formatINR(pkg.pricing.extraGuestPrice))}
        </p>
      ) : null}
      <p className="mt-3 text-muted">{tl(pkg.summary, locale)}</p>
      <h4 className="mt-4 text-xs font-semibold uppercase tracking-widest text-faint">{t.common.includes}</h4>
      <ul className="mt-2 space-y-1 text-sm">
        {pkg.includes.map((i) => (
          <li key={i.en} className="flex gap-2">
            <span aria-hidden="true" className="text-accent">•</span>
            {tl(i, locale)}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-5">
        {bookable ? (
          <Link href={bookHref} className="ts-btn ts-btn-primary w-full">
            {t.common.bookThis}
          </Link>
        ) : (
          <span className="ts-btn ts-btn-ghost w-full" aria-disabled="true" data-testid="coming-soon">
            {t.common.comingSoon}
          </span>
        )}
      </div>
    </article>
  );
}

export function Faq({ items, title, open = false }: { items: { q: string; a: string }[]; title?: string; open?: boolean }) {
  if (open)
    return (
      <div className="space-y-7" data-testid="faq-list">
        {title && <h2 className="mb-2">{title}</h2>}
        {items.map((f) => (
          <div key={f.q}>
            <h3 className="t-h2">{f.q}</h3>
            <p className="mt-2 max-w-3xl text-muted">{f.a}</p>
          </div>
        ))}
      </div>
    );
  return (
    <div>
      {title && <h2 className="mb-4">{title}</h2>}
      <div className="space-y-2">
        {items.map((f) => (
          <details key={f.q} className="ts-card group p-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
              <h3 className="font-sans text-base font-semibold leading-snug">{f.q}</h3>
              <span aria-hidden="true" className="text-accent transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

export function HowItWorks({ t }: { t: Dict }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-4">
      {t.home.steps.map((s, i) => (
        <li key={s.t} className="ts-card p-5">
          <span className="font-heading text-3xl font-extrabold text-accent">{i + 1}</span>
          <h3 className="mt-2 font-bold">{s.t}</h3>
          <p className="mt-1 text-sm text-muted">{s.d}</p>
        </li>
      ))}
    </ol>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
          <span className="text-muted">{i}</span>
        </li>
      ))}
    </ul>
  );
}

/** Closing call-to-action band on the lavender canvas: a title, one line and up to two buttons. */
export function CtaBand({
  title,
  text,
  primary,
  secondary,
}: {
  title: string;
  text: string;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    <section className="ts-band-lavender ts-section" data-testid="cta-band">
      <Container>
        <h2 className="max-w-3xl">{title}</h2>
        <p className="mt-3 max-w-2xl text-lg text-muted">{text}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={primary.href} className="ts-btn ts-btn-primary ts-btn-lg">
            {primary.label}
          </Link>
          {secondary && (
            <Link href={secondary.href} className="ts-btn ts-btn-ghost ts-btn-lg">
              {secondary.label}
            </Link>
          )}
        </div>
      </Container>
    </section>
  );
}
