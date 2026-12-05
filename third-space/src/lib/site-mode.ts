/**
 * Booking-only mode (SITE_MODE=booking). The public site is just the booking flow plus what the law and the guest need
 * (my booking, account, policies, contact). Marketing pages redirect (307, so it is reversible) to /book.
 * Staff panel, staff app, APIs and files are never affected. Read at request time, so it can be switched with an env var.
 */
export function isBookingOnly(): boolean {
  return process.env.SITE_MODE === "booking";
}

/** Marketing paths that are redirected in booking-only mode, and where each one goes. "/visit" goes to the contact page (address and map). */
export const BOOKING_ONLY_REDIRECTS: Record<string, string> = {
  "/": "/book",
  "/visit": "/contact",
};
export const BOOKING_ONLY_BLOCKED_PREFIXES = [
  "/private-theatre",
  "/podcast-studio",
  "/creative-studio",
  "/celebrations",
  "/celebrate",
  "/creator-plans",
  "/pricing",
  "/gallery",
  "/about",
  "/faqs",
  "/features",
  "/watch",
  "/create",
];

export function bookingOnlyTarget(pathname: string): string | null {
  if (BOOKING_ONLY_REDIRECTS[pathname]) return BOOKING_ONLY_REDIRECTS[pathname];
  for (const p of BOOKING_ONLY_BLOCKED_PREFIXES) if (pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + "-")) return "/book";
  return null;
}
