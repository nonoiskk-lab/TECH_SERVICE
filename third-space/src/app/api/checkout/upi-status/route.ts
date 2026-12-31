import { db } from "@/server/db";
import { json } from "@/lib/api";
import { clientKey, rateLimit } from "@/server/rate-limit";

/**
 * Lets a guest's own open confirmation tab notice, without a manual reload, once staff confirm (or release) a UPI
 * payment they already sent a transaction ID for — the page polls this while waiting. Returns only the booking's
 * status, and only to whoever holds its own access token (the same check as /api/checkout/upi-proof).
 */
export async function GET(req: Request) {
  if (!(await rateLimit(await clientKey("upi-status"), 100, 600))) return json({ error: "RATE_LIMITED" }, 429);
  const url = new URL(req.url);
  const bookingId = url.searchParams.get("bookingId") ?? "";
  const token = url.searchParams.get("token") ?? "";
  if (!bookingId || !token) return json({ error: "BAD_REQUEST" }, 400);
  const b = await db.booking.findUnique({ where: { id: bookingId }, select: { status: true, accessToken: true } });
  if (!b || b.accessToken !== token) return json({ error: "NOT_FOUND" }, 404);
  return json({ status: b.status });
}
