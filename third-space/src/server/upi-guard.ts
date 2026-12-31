import "server-only";
import { db } from "./db";
import { audit } from "./audit";
import { booking as bookingCfg } from "@/config/site";

/** `clientKey()` returns "prefix:<hash>"; only the hash (never the address) is stored or compared. */
export const ipHashOf = (key: string) => key.slice(key.indexOf(":") + 1);

/**
 * UPI anti-abuse. A guest who says "I paid" keeps a slot held for `upiVerifyHours` while staff check the money. Without a limit one
 * person could park many slots with made-up transaction IDs. "Unverified" = a UPI payment with a transaction ID submitted that staff
 * have not decided yet. Counted per phone number and per hashed network address (stored on the booking as utm._ip).
 */
export async function unverifiedUpi(opts: { phone: string; ipHash?: string; excludeBookingId?: string }) {
  const base = { provider: "upi", kind: { not: "refund" }, status: "pending", booking: { status: "pending_payment", id: opts.excludeBookingId ? { not: opts.excludeBookingId } : undefined } } as const;
  const [byPhone, byIp] = await Promise.all([
    db.payment.count({ where: { ...base, booking: { ...base.booking, guestPhone: opts.phone } } }),
    opts.ipHash ? db.payment.count({ where: { ...base, booking: { ...base.booking, utm: { path: ["_ip"], equals: opts.ipHash } } } }) : Promise.resolve(0),
  ]);
  return { byPhone, byIp };
}

/** Returns which limit was hit ("phone" or "ip"), or null if the guest may go on. Every refusal is written to the audit log. */
export async function checkUpiLimit(opts: { phone: string; ipHash?: string; excludeBookingId?: string; entity: string; entityId: string; stage: "hold" | "proof" }): Promise<"phone" | "ip" | null> {
  const max = bookingCfg.upiMaxUnverified;
  const maxIp = bookingCfg.upiMaxUnverifiedPerIp;
  const c = await unverifiedUpi(opts);
  const hit = c.byPhone >= max ? "phone" : c.byIp >= maxIp ? "ip" : null;
  if (hit) {
    await audit(null, "guest", "payment.upi_hold_refused", opts.entity, opts.entityId, { stage: opts.stage, limit: hit, max: hit === "ip" ? maxIp : max, byPhone: c.byPhone, byIp: c.byIp, phoneEnd: opts.phone.slice(-4), ipHash: opts.ipHash });
  }
  return hit;
}
