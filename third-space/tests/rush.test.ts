import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const TAG = "vitest-rush";
// Far-future dates so no other test (or the launch date) gets in the way.
const istDay = (n: number) => `2033-04-${String(n).padStart(2, "0")}`;
// The public read path uses the real clock, so its test day has to sit inside the booking window.
const liveDay = new Date(Date.now() + 40 * 86400_000 + 5.5 * 3600_000).toISOString().slice(0, 10);

async function cleanup() {
  await prisma.payment.deleteMany({ where: { booking: { guestName: TAG } } });
  await prisma.policyAcceptance.deleteMany({ where: { booking: { guestName: TAG } } });
  await prisma.booking.deleteMany({ where: { guestName: TAG } });
  await prisma.customer.deleteMany({ where: { phone: "9000077701" } });
  await prisma.hold.deleteMany({ where: { packageId: "podcast", start: { gte: new Date("2033-04-01T00:00:00+05:30"), lt: new Date("2033-05-01T00:00:00+05:30") } } });
  await prisma.hold.deleteMany({ where: { packageId: "podcast", start: { gte: new Date(`${liveDay}T00:00:00+05:30`), lt: new Date(`${liveDay}T23:59:00+05:30`) } } });
}
beforeAll(cleanup);
afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

function draft() {
  return {
    packageId: "podcast", mode: "create", addOnIds: [], sessionInput: {}, durationMinutes: 60,
    guest: { name: TAG, phone: "9000077701", email: "rush@example.com" }, guestCount: 1, locale: "en",
    subtotal: 100000, discount: 0, tax: 0, total: 100000, specialRequests: "", utm: {},
    acceptance: { locale: "en", allParticipantsAdult: true, guestsInformed: true, venueRulesAccepted: true, recordingConsent: true, promotionalConsent: false, marketingConsent: false },
  };
}

describe("rush hour: many guests at the same moment", () => {
  it("30 guests tap the same slot at once: exactly one gets it, the rest are told it is taken", async () => {
    const { holds, SlotTakenError } = await import("@/server/slots");
    const start = `${istDay(5)}T11:00:00+05:30`;
    const now = new Date("2033-03-01T10:00:00+05:30");
    const results = await Promise.allSettled(Array.from({ length: 30 }, () => holds.create("podcast", start, 60, now)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rejected).toHaveLength(29);
    expect(rejected.every((r) => r.reason instanceof SlotTakenError)).toBe(true);
  });

  it("the same hold sent to checkout twice at once (double tap) makes one booking, not two", async () => {
    const { holds, createBooking } = await import("@/server/slots");
    const h = await holds.create("podcast", `${istDay(6)}T12:00:00+05:30`, 60, new Date());
    const opts = { status: "pending_payment" as const, payment: { provider: "upi", kind: "advance" as const, orderId: undefined, amount: 50000, status: "created" as const } };
    const results = await Promise.allSettled([
      createBooking(draft(), h.id, { ...opts, payment: { ...opts.payment, orderId: `upi_rush_a_${h.id}` } }),
      createBooking(draft(), h.id, { ...opts, payment: { ...opts.payment, orderId: `upi_rush_b_${h.id}` } }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(failed?.reason?.message).toBe("HOLD_EXPIRED");
    expect(await prisma.booking.count({ where: { holdId: h.id } })).toBe(1);
  });

  it("a slot someone just took reads as not vacant on the very next (fresh) read, and the short cache is cleared by the write", async () => {
    const { availability, holds } = await import("@/server/slots");
    const date = liveDay;
    // Fill the read cache first, then take a slot: the cached list must not keep showing it as vacant.
    const before = await availability.slotsFor(date, "podcast", 60);
    const free = before.find((s) => s.status === "available");
    expect(free).toBeTruthy();
    await holds.create("podcast", free!.start, 60, new Date());
    const after = await availability.slotsFor(date, "podcast", 60);
    expect(after.find((s) => s.start === free!.start)?.status).toBe("held");
  });
});
