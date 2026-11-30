import Image from "next/image";
import type { Photo } from "@/config/images";

/** A wide, rounded 16:9 picture for content pages. Space is reserved by the aspect box (no layout shift); loads lazily below the fold. */
export function PhotoBand({ photo, className = "", testId = "photo-band" }: { photo: Photo; className?: string; testId?: string }) {
  return (
    <div
      className={`relative mx-auto aspect-video w-full max-w-[960px] overflow-hidden rounded-[24px] ring-1 ring-[#FF7A1A]/60 sm:rounded-[32px] ${className}`}
      style={{ boxShadow: "0 14px 34px rgba(120, 60, 10, 0.12)" }}
      data-testid={testId}
    >
      <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 960px, 100vw" className="object-cover" />
    </div>
  );
}
