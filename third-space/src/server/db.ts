import "server-only";
import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { __tsPrisma?: PrismaClient };
/**
 * One client per server instance. Transactions may wait up to 10 s for a free connection and run up to 15 s:
 * at a rush (many guests holding slots at once) the slot lock queues writers one after another, and Prisma's
 * defaults (2 s wait, 5 s run) would turn that short queue into errors instead of a brief wait.
 */
export const db = (g.__tsPrisma ??= new PrismaClient({ transactionOptions: { maxWait: 10_000, timeout: 15_000 } }));

/** True for errors that mean "the database is busy right now", where a retry is the right answer. */
export function isDbBusy(e: unknown): boolean {
  const code = (e as { code?: string } | null)?.code;
  const msg = e instanceof Error ? e.message : "";
  // P2024: no free connection in time. P2028: transaction could not start / timed out. P2034: write conflict, retry.
  return code === "P2024" || code === "P2028" || code === "P2034" || /max clients|too many (clients|connections)|Timed out fetching a new connection/i.test(msg);
}
