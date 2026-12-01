import type { Dict } from "@/i18n";
import type { GalleryItem, TestimonialItem } from "@/server/content";
import Image from "next/image";
import { GALLERY_SHOTS } from "@/config/images";
import { ModeBadge } from "@/components/mode-badge";

/**
 * Gallery: the three venue pictures as an editorial layout: one wide 16:9 feature (the private theatre, shown at its natural proportions, not cropped),
 * then podcast and creative studio side by side. Each has its mode badge and a short caption. `compact` is the home-page version
 * ("INSIDE THIRD SPACE"): same layout, with the two studio pictures at 4:3 so the section stays short. Space is reserved by aspect boxes (no layout
 * shift); only the first picture of the full gallery page loads eagerly, everything else is lazy.
 */
export function GalleryShowcase({ t, compact = false }: { t: Dict; compact?: boolean }) {
  const caption = t.pages.galleryCaptions;
  const names = { theatre: t.nav.watch, podcast: t.nav.create, studio: t.nav.creative };
  return (
    <div className="grid gap-5 text-left md:grid-cols-2" data-testid="gallery-showcase">
      {GALLERY_SHOTS.map((g, i) => {
        const feature = i === 0;
        return (
          <figure key={g.id} className={`ts-card group overflow-hidden ${feature ? "md:col-span-2" : ""}`} data-testid={`gallery-${g.id}`}>
            <div className={`relative w-full overflow-hidden ${feature ? "aspect-video" : compact ? "aspect-[4/3]" : "aspect-square"}`}>
              <Image
                src={g.photo.src}
                alt={g.photo.alt}
                fill
                priority={feature && !compact}
                sizes={feature ? "(min-width: 1280px) 1168px, 100vw" : "(min-width: 1280px) 576px, (min-width: 768px) 50vw, 100vw"}
                className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                style={{ objectPosition: "50% 50%" }}
              />
            </div>
            <figcaption className="flex items-start gap-3 p-4 sm:p-5">
              <ModeBadge mode={g.id} className="mt-0.5 h-8 w-8 shrink-0" />
              <span>
                <span className="block font-semibold">{names[g.id]}</span>
                <span className="mt-0.5 block text-sm text-muted">{caption[g.id]}</span>
              </span>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

/** Extra photos added by the owner in the admin panel (external URLs). Shows nothing when there are none. */
export function GalleryGrid({ images, limit }: { images: GalleryItem[]; limit?: number }) {
  if (images.length === 0) return null;
  const list = limit ? images.slice(0, limit) : images;
  return (
    <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3" data-testid="gallery">
      {list.map((g) => (
        // eslint-disable-next-line @next/next/no-img-element -- admin-supplied external URLs
        <img key={g.id} src={g.url} alt={g.alt} loading="lazy" className="aspect-square w-full rounded-2xl border border-line object-cover" />
      ))}
    </div>
  );
}

export function Testimonials({ items }: { items: TestimonialItem[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-3" data-testid="testimonials">
      {items.map((x) => (
        <figure key={x.id} className="ts-card ts-glow p-6">
          {x.rating ? (
            <p className="text-warm" aria-label={`${x.rating}/5`}>
              {"★".repeat(Math.max(0, Math.min(5, x.rating)))}
            </p>
          ) : null}
          <blockquote className="mt-2 text-muted">“{x.text}”</blockquote>
          <figcaption className="mt-4 text-sm">
            <strong>{x.name}</strong> <span className="text-faint">· {x.source}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function MapEmbed({ address, title }: { address: string; title: string }) {
  return (
    <iframe
      title={title}
      src={`https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`}
      className="aspect-video w-full rounded-2xl border border-line"
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
    />
  );
}

/** Equipment / facilities table for a space. Renders nothing when staff have not entered a list. */
export function EquipmentList({ items, title }: { items: { name: string; detail: string }[]; title: string }) {
  if (items.length === 0) return null;
  return (
    <section className="ts-section" id="equipment" aria-labelledby="equipment-h">
      <div className="mx-auto max-w-[var(--ts-maxw)] px-4">
        <h2 id="equipment-h" className="mb-8 text-3xl leading-tight sm:text-5xl">
          {title}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="equipment">
          {items.map((i) => (
            <li key={i.name + i.detail} className="ts-card p-5">
              <p className="font-semibold">{i.name}</p>
              {i.detail && <p className="mt-1 text-sm text-muted">{i.detail}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
