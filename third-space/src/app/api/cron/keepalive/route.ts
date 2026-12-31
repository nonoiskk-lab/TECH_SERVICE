import { db } from "@/server/db";

/**
 * Daily keep-alive for the database (Vercel Cron, see vercel.json). The Supabase free plan pauses a project after
 * a stretch without activity; when that happened on 12 Dec 2026 every slot lookup failed and nobody could book.
 * This runs one read-only `SELECT 1`: no data in, no data out, nothing to protect, so it needs no secret.
 * Calls are throttled per server instance so the URL cannot be used to load the database.
 */
let lastPing = 0;

export async function GET() {
  const now = Date.now();
  if (now - lastPing < 60_000) return Response.json({ ok: true, cached: true });
  lastPing = now;
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ ok: true });
  } catch {
    lastPing = 0;
    return Response.json({ ok: false }, { status: 503 });
  }
}
