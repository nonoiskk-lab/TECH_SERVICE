import Image from "next/image";
import type { Photo } from "@/config/images";

/** A wide, rounded-lg 16:9 picture for content pages. Space is reserved by the aspect box (no layout shift); loads lazily below the fold. */
export function PhotoBand({ photo, className = "", testId = "photo-band" }: { photo: Photo; className?: string; testId?: string }) {
  return (
    <div
      className={`ts-media mx-auto aspect-video w-full max-w-[960px] ${className}`}
      data-testid={testId}
    >
      <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 960px, 100vw" className="object-cover" />
    </div>
  );
}
