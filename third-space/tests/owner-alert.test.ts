import { describe, it, expect, afterAll, beforeEach, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test";

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const TAG = "vitest-owner-alert";
let seq = 0;

/** A confirmed booking, created the same way checkout does for a pay-at-venue / already-paid booking. */
async function confirmedBooking() {
  const n = ++seq;
  const id = `${TAG}-${n}-${Date.now()}`;
  const start = new Date(Date.UTC(2032, 5, 10 + n, 10, 0, 0));
  await prisma.booking.create({
    data: {
      id,
      accessToken: id,
      packageId: "podcast",
      packageName: "Podcast Studio",
      service: "podcast",
      mode: "create",
      resource: "studio",
      start,
      end: new Date(start.getTime() + 5_400_000),
      guestName: `${TAG} Guest`,
      guestPhone: `70000${String(n).padStart(5, "0")}`,
      guestEmail: `guest${n}@example.com`,
      guestCount: 2,
      locale: "en",
      total: 300000,
      subtotal: 300000,
      discount: 0,
      tax: 0,
      advancePaid: 150000,
      balanceDue: 150000,
      status: "confirmed",
      durationMinutes: 90,
      source: "test",
      specialRequests: "",
    },
  });
  return id;
}

async function cleanup() {
  await prisma.notification.deleteMany({ where: { OR: [{ booking: { guestName: { startsWith: TAG } } }, { body: { contains: TAG } }] } });
  await prisma.booking.deleteMany({ where: { guestName: { startsWith: TAG } } });
}

beforeEach(async () => {
  await cleanup();
  delete process.env.WHATSAPP_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  delete process.env.WHATSAPP_TEMPLATE_OWNER_NEW_BOOKING;
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("owner alert on a new booking", () => {
  it("queues a WhatsApp + email alert to the owner (contact.whatsapp / contact.email), alongside the guest's own message, the moment a booking is confirmed", async () => {
    const { notifyBooking } = await import("@/server/notify");
    const { contact } = await import("@/config/site");
    const id = await confirmedBooking();

    await notifyBooking(id, "booking_confirmed");

    const rows = await prisma.notification.findMany({ where: { bookingId: id }, orderBy: [{ channel: "asc" }, { kind: "asc" }] });
    expect(rows).toHaveLength(4); // guest whatsapp + guest email + owner whatsapp + owner email

    const owner = rows.filter((r) => r.kind === "owner_new_booking");
    expect(owner).toHaveLength(2);
    expect(owner.every((r) => r.status === "queued")).toBe(true); // no provider configured in this test

    const ownerEmail = owner.find((r) => r.channel === "email")!;
    expect(ownerEmail.to).toBe(contact.email);

    const ownerWhatsapp = owner.find((r) => r.channel === "whatsapp")!;
    expect(ownerWhatsapp.to).toBe(contact.whatsapp.replace(/\D/g, "").slice(-10));

    // The owner's message carries the guest's own details, not just a booking ID.
    for (const r of owner) {
      expect(r.body).toContain(`${TAG} Guest`);
      expect(r.body).toContain(id);
      expect(r.body).toMatch(/70000\d{5}/); // guest phone
      expect(r.body).toContain(`guest${seq}@example.com`);
      expect(r.body).toContain("Podcast Studio");
    }

    const guest = rows.filter((r) => r.kind === "booking_confirmed");
    expect(guest).toHaveLength(2);
  });

  it("does not alert the owner for events that are not a fresh confirmation (e.g. a reminder)", async () => {
    const id = await confirmedBooking();
    const { notifyBooking } = await import("@/server/notify");
    await notifyBooking(id, "reminder_24h");
    const owner = await prisma.notification.count({ where: { bookingId: id, kind: "owner_new_booking" } });
    expect(owner).toBe(0);
  });

  it("sends both alerts for real once WhatsApp and email providers are configured, using a one-variable WhatsApp template", async () => {
    process.env.WHATSAPP_TOKEN = "test-token";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
    process.env.WHATSAPP_TEMPLATE_OWNER_NEW_BOOKING = "owner_alert_en";
    process.env.RESEND_API_KEY = "test-resend-key";
    process.env.EMAIL_FROM = "noreply@example.com";

    const calls: { url: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url: String(url), body: JSON.parse(String(init.body)) });
        return { ok: true, status: 200, text: async () => "" } as Response;
      }),
    );

    const { notifyBooking } = await import("@/server/notify");
    const { contact } = await import("@/config/site");
    const id = await confirmedBooking();
    await notifyBooking(id, "booking_confirmed");

    const owner = await prisma.notification.findMany({ where: { bookingId: id, kind: "owner_new_booking" } });
    expect(owner.every((r) => r.status === "sent")).toBe(true);

    // Two WhatsApp calls happen (guest + owner); the owner's is the one addressed to the owner's number.
    const ownerPhone = `91${contact.whatsapp.replace(/\D/g, "").slice(-10)}`;
    const waCall = calls.find((c) => c.url.includes("graph.facebook.com") && c.body.to === ownerPhone)!;
    expect(waCall).toBeTruthy();
    const params = (waCall.body.template as { components: { parameters: { text: string }[] }[] }).components[0]!.parameters;
    expect(params).toHaveLength(1); // the whole message as {{1}}, not the 4-field guest layout
    expect(params[0]!.text).toContain(`${TAG} Guest`);

    // Two email calls happen (guest + owner); the owner's is the one addressed to contact.email.
    const emailCall = calls.find((c) => c.url.includes("api.resend.com") && c.body.to === contact.email)!;
    expect(emailCall).toBeTruthy();

    // Both the guest's and the owner's email carry the booking ticket as a PDF attachment.
    const guestEmailCall = calls.find((c) => c.url.includes("api.resend.com") && c.body.to !== contact.email)!;
    for (const call of [guestEmailCall, emailCall]) {
      const attachments = call.body.attachments as { filename: string; content: string }[];
      expect(attachments).toHaveLength(1);
      expect(attachments[0]!.filename).toBe(`THIRD-SPACE-Ticket-${id}.pdf`);
      expect(Buffer.from(attachments[0]!.content, "base64").toString("latin1").startsWith("%PDF-")).toBe(true);
    }
  });
});
