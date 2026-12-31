import "server-only";
import { createHash, randomInt } from "node:crypto";
import { after } from "next/server";
import { db } from "@/server/db";

/**
 * One-time email codes for staff login — the replacement for name/password. Mirrors the shape of the
 * guest phone OTP (src/server/otp.ts): hashed codes, 10-minute expiry, 5 attempts, one-time use, and
 * the same ADMIN_OTP_MODE override pattern as OTP_MODE there, since `next start` (used by every e2e
 * test server) sets NODE_ENV=production same as a real deploy, so NODE_ENV alone can't tell them apart.
 */
export const MOCK_CODE = "123456";
function isMock(): boolean {
  const m = (process.env.ADMIN_OTP_MODE ?? "").trim().toLowerCase();
  if (m === "mock") return true;
  if (m === "real") return false;
  return process.env.NODE_ENV !== "production";
}
const hash = (email: string, code: string) => createHash("sha256").update(`${email}:${code}:${process.env.AUTH_SECRET ?? ""}`).digest("hex");

async function deliver(email: string, code: string) {
  if (isMock()) return;
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) throw new Error("EMAIL_PROVIDER_NOT_CONFIGURED");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: email,
      subject: "Your THIRD SPACE admin login code",
      text: `Your one-time login code is ${code}. It expires in 10 minutes and works once. If you did not ask for this, ignore it.`,
    }),
    // A plain fetch with no signal can hang indefinitely on a stalled provider.
    signal: AbortSignal.timeout(8000),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response);
  if (!r.ok) throw new Error(`email_${r.status}: ${(await r.text()).slice(0, 200)}`);
}

export async function sendLoginCode(email: string) {
  const code = isMock() ? MOCK_CODE : String(randomInt(100000, 1000000));
  await db.staffLoginCode.upsert({
    where: { email },
    create: { email, codeHash: hash(email, code), expiresAt: new Date(Date.now() + 10 * 60_000) },
    update: { codeHash: hash(email, code), expiresAt: new Date(Date.now() + 10 * 60_000), attempts: 0 },
  });
  // Deliver after this request's response has already gone out, not before: awaiting a live call to the
  // email provider here would make a request for a real account visibly slower than one for an email
  // with no account at all (which never reaches this function) - a timing side-channel that defeats the
  // whole point of the caller returning the identical message either way.
  after(() => deliver(email, code).catch((e: unknown) => console.error("admin login code send failed:", e instanceof Error ? e.message : e)));
}

export async function verifyLoginCode(email: string, code: string): Promise<boolean> {
  const row = await db.staffLoginCode.findUnique({ where: { email } });
  if (!row || row.expiresAt < new Date() || row.attempts >= 5) return false;
  const ok = row.codeHash === hash(email, code);
  if (ok) await db.staffLoginCode.delete({ where: { email } });
  else await db.staffLoginCode.update({ where: { email }, data: { attempts: { increment: 1 } } });
  return ok;
}
