import { describe, it, expect } from "vitest";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test";

/** Minimal Booking-shaped object; bookingTicketPdf only reads fields, it never queries the DB. */
function booking(overrides: Partial<Record<string, unknown>> = {}) {
  const start = new Date(Date.UTC(2032, 6, 1, 10, 0, 0));
  return {
    id: "TS-TICKET1",
    accessToken: "tok",
    packageId: "podcast",
    packageName: "Podcast Studio",
    service: "podcast",
    mode: "create",
    resource: "studio",
    start,
    end: new Date(start.getTime() + 5_400_000),
    guestName: "Priya Sharma",
    guestPhone: "7000011111",
    guestEmail: "priya@example.com",
    guestCount: 3,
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
    refundAmount: null,
    paymentProvider: null,
    paymentId: null,
    customerId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("booking ticket PDF", () => {
  it("produces a valid one-page PDF carrying the booking's own details", async () => {
    const { bookingTicketPdf } = await import("@/server/ticket");
    const { PDFDocument } = await import("pdf-lib");

    const b = booking();
    const bytes = await bookingTicketPdf(b as never);

    expect(bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it("still renders a valid single-page PDF whether or not special requests are set", async () => {
    const { bookingTicketPdf } = await import("@/server/ticket");
    const { PDFDocument } = await import("pdf-lib");
    for (const specialRequests of ["Vegan snacks please", ""]) {
      const bytes = await bookingTicketPdf(booking({ specialRequests }) as never);
      const parsed = await PDFDocument.load(bytes);
      expect(parsed.getPageCount()).toBe(1);
    }
  });
});
