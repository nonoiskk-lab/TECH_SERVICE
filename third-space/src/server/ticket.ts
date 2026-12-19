import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import type { Booking } from "@prisma/client";
import { paiseToInput as rupees } from "@/lib/money";
import { getPackage } from "@/config/packages";
import { contact, siteUrl } from "@/config/site";
import { istTimeLabel, toIstIso } from "@/server/slots/time";

function when(b: Booking) {
  const day = b.start.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  return `${day}, ${istTimeLabel(toIstIso(b.start))}`;
}

/**
 * One-page PDF ticket for a confirmed booking: the same details as the booking_confirmed
 * message, laid out to print or show at the door, plus a QR the venue scans at check-in.
 * It encodes the staff-only link (`/staff/<id>`, which requires a staff login), the same
 * value TicketQr draws on the manage-booking page, so holding the ticket reveals nothing.
 */
export async function bookingTicketPdf(b: Booking): Promise<Buffer> {
  const pkg = getPackage(b.packageId)?.name.en ?? b.packageName ?? b.packageId;
  const doc = await PDFDocument.create();
  const pageWidth = 420;
  const pageHeight = 612;
  const page = doc.addPage([pageWidth, pageHeight]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.11, 0.08, 0.06);
  const muted = rgb(0.42, 0.38, 0.35);
  const left = 32;
  let y = pageHeight - 40;

  function draw(text: string, { size = 11, font = regular, color = ink, gap = 16 }: { size?: number; font?: typeof regular; color?: typeof ink; gap?: number } = {}) {
    page.drawText(text, { x: left, y, size, font, color });
    y -= gap;
  }

  draw("THIRD SPACE", { size: 20, font: bold, gap: 22 });
  draw("Booking Ticket", { size: 12, color: muted, gap: 30 });

  draw(`Booking ${b.id}`, { size: 13, font: bold, gap: 20 });
  draw(pkg, { size: 13, font: bold, gap: 18 });
  draw(when(b), { size: 12, gap: 18 });
  draw(`${b.guestCount} guest(s)`, { size: 11, color: muted, gap: 26 });

  draw("Guest", { size: 10, color: muted, gap: 14 });
  draw(b.guestName, { size: 12, font: bold, gap: 16 });
  draw(b.guestPhone, { size: 11, gap: 14 });
  draw(b.guestEmail, { size: 11, gap: 26 });

  draw(`Total: Rs ${rupees(b.total)}`, { size: 11, gap: 14 });
  draw(`Paid: Rs ${rupees(b.advancePaid)}`, { size: 11, gap: 14 });
  draw(`Due at venue: Rs ${rupees(b.balanceDue)}`, { size: 11, font: bold, gap: 26 });

  if (b.specialRequests) draw(`Special requests: ${b.specialRequests}`, { size: 10, color: muted, gap: 22 });

  const qrSize = 150;
  const qrPng = await QRCode.toBuffer(`${siteUrl()}/staff/${b.id}`, { errorCorrectionLevel: "M", margin: 1, width: qrSize * 2 });
  const qrImage = await doc.embedPng(qrPng);
  const qrX = pageWidth - 32 - qrSize;
  const qrY = 150;
  page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });
  page.drawText("Scan at check-in", { x: qrX, y: qrY - 14, size: 8, font: regular, color: muted });

  y = Math.min(y, qrY - 34);
  draw("18+ only. Every guest brings a government photo ID.", { size: 9, color: muted, gap: 14 });
  if (contact.fullAddress) draw(contact.fullAddress, { size: 9, color: muted, gap: 14 });
  draw(`Help: ${contact.phone}`, { size: 9, color: muted, gap: 0 });

  const bytes = await doc.save();
  return Buffer.from(bytes);
}
