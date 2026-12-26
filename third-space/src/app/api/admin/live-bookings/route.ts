import { json } from "@/lib/api";
import { can, currentSession } from "@/server/admin/auth";
import { db } from "@/server/db";

/**
 * Lets the admin panel show a new booking the moment it lands, on every admin page, without a manual
 * reload — logged-in staff poll this from wherever they are. Scoped to the signed-in staff session's own
 * cookie (the same one every admin page already requires), not a public endpoint.
 */
export async function GET(req: Request) {
  const session = await currentSession();
  if (!session) return json({ error: "UNAUTHENTICATED" }, 401);
  if (!can(session.role, "bookings.view")) return json({ error: "FORBIDDEN" }, 403);

  const url = new URL(req.url);
  const sinceRaw = url.searchParams.get("since") ?? "";
  const since = new Date(sinceRaw);
  if (!sinceRaw || Number.isNaN(since.getTime())) return json({ error: "BAD_REQUEST" }, 400);

  const bookings = await db.booking.findMany({
    where: { createdAt: { gt: since } },
    orderBy: { createdAt: "asc" },
    take: 20,
    select: { id: true, guestName: true, packageName: true, total: true, start: true, status: true, createdAt: true, source: true },
  });
  return json({ serverNow: new Date().toISOString(), bookings });
}
