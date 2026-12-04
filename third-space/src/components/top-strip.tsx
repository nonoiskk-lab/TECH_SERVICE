import Link from "next/link";
import type { Dict } from "@/i18n";
import { isBookingOnly } from "@/lib/site-mode";

/**
 * Slim announcement strip above the header: the brand line the live site already carries ("Your Voice. Your Space. Your Story."),
 * the positioning line from tablet up, and a link to the free visit. Not part of the sticky header, so it scrolls away.
 */
export function TopStrip({ t }: { t: Dict }) {
  const only = isBookingOnly();
  return (
    <div className="ts-strip" data-testid="top-strip">
      <p>
        <strong>{`${t.home.heroAccent} ${t.home.heroRest}`}</strong>
        <span className="hidden lg:inline"> {t.pages.positioning}</span>
        {!only && (
          <Link href="/visit" className="ts-strip-link hidden sm:inline">
            {t.home2.ctaVisit} <span aria-hidden="true">→</span>
          </Link>
        )}
      </p>
    </div>
  );
}
