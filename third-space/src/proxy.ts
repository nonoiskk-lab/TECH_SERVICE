import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { bookingOnlyTarget } from "@/lib/site-mode";

// Booking-only mode: send marketing pages to the booking flow. Does nothing unless SITE_MODE=booking.
export function proxy(request: NextRequest) {
  if (process.env.SITE_MODE !== "booking") return NextResponse.next();
  const target = bookingOnlyTarget(request.nextUrl.pathname);
  if (!target) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = target;
  return NextResponse.redirect(url, 307);
}

export const config = {
  matcher: ["/", "/visit", "/private-theatre/:path*", "/private-theatre-in-dhanbad", "/podcast-studio/:path*", "/podcast-studio-in-dhanbad", "/creative-studio/:path*", "/celebrations/:path*", "/celebrate", "/creator-plans/:path*", "/pricing/:path*", "/gallery/:path*", "/about/:path*", "/faqs/:path*", "/features/:path*", "/watch", "/create"],
};
