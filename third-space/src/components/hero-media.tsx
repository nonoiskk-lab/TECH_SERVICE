import Image from "next/image";
import { HERO_PHOTO, HERO_TILES, type Photo } from "@/config/images";
import { ModeBadge, type Mode } from "./mode-badge";
import { RoomScene, PodcastScene, CreatorScene } from "./illustrations";

/**
 * Home hero picture: a doorway-arch frame (the same shape as the logo mark) with the theatre photo, and two
 * small overlapping tiles for the podcast and creative studios, each with its mode badge.
 * Without a real photo the original illustrations fill the same frames, so the layout is identical either way.
 * Sizes are reserved by aspect-ratio boxes, so nothing shifts when images load.
 */
function Tile({ mode, label, photo, className }: { mode: Mode; label: string; photo: Photo | null; className: string }) {
  return (
    <div className={`absolute z-10 w-[40%] overflow-hidden rounded-2xl border-4 border-white bg-white shadow-[var(--ts-shadow-cover)] ${className}`}>
      <div className="relative aspect-[4/3] w-full">
        {photo ? (
          <Image src={photo.src} alt={photo.alt} fill sizes="200px" className="object-cover" />
        ) : mode === "podcast" ? (
          <PodcastScene className="h-full w-full" />
        ) : (
          <CreatorScene className="h-full w-full" />
        )}
      </div>
      <p className="flex items-center gap-1.5 bg-white px-2 py-1.5 text-[12px] font-semibold text-text">
        <ModeBadge mode={mode} className="h-5 w-5 shrink-0" />
        {label}
      </p>
    </div>
  );
}

export function HeroMedia({ labels }: { labels: { theatre: string; podcast: string; studio: string } }) {
  if (HERO_PHOTO) {
    // One wide interior (theatre, podcast and creative studio in a single frame). Clean rounded rectangle, no overlays.
    // Phones use 4:3 (shows about 75% of the width, positioned so the podcast desk, studio set and screen all stay in view);
    // from 640 px up the whole 16:9 picture is shown, uncropped. The aspect box reserves the space, so nothing shifts.
    // On wide screens the picture grows past the column toward the page edge (up to 96 px, keeping 24 px of margin), so the text and both buttons keep their width.
    return (
      <div
        className="relative mx-auto w-full max-w-[720px] lg:ml-0 lg:w-auto lg:mr-[calc(-1*clamp(0px,(100vw_-_1200px)/2_-_24px,96px))] lg:max-w-none"
        data-testid="hero-media"
        data-photo="real"
      >
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-[24px] bg-[var(--ts-bg-raised)] ring-1 ring-[#FF7A1A]/70 sm:aspect-video sm:rounded-[32px]"
          style={{ boxShadow: "0 14px 34px rgba(120, 60, 10, 0.14)" }}
        >
          <Image
            src={HERO_PHOTO.src}
            alt={HERO_PHOTO.alt}
            fill
            priority
            sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, (min-width: 640px) 720px, 100vw"
            className="object-cover object-[42%_50%] sm:object-center"
          />
        </div>
      </div>
    );
  }
  return (
    <div className="relative mx-auto w-full max-w-[440px] pb-8" data-testid="hero-media" data-photo="illustration">
      <div
        className="relative aspect-[4/5] w-full overflow-hidden border-4 border-white bg-[var(--ts-bg-raised)]"
        style={{ borderRadius: "999px 999px 28px 28px", boxShadow: "0 0 0 2px var(--ts-gold), var(--ts-shadow-cover)" }}
      >
        <div aria-hidden="true" className="flex h-full w-full items-center">
          <div className="aspect-[5/4] w-full">
            <RoomScene className="h-full w-full" />
          </div>
        </div>
        <p className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-white/90 px-3 py-2 text-[13px] font-semibold text-text">
          <ModeBadge mode="theatre" className="h-6 w-6 shrink-0" />
          {labels.theatre}
        </p>
      </div>
      <Tile mode="podcast" label={labels.podcast} photo={HERO_TILES.podcast} className="-left-2 bottom-0 sm:-left-8" />
      <Tile mode="studio" label={labels.studio} photo={HERO_TILES.studio} className="-right-2 top-24 sm:-right-8" />
    </div>
  );
}
