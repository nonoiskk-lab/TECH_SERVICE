import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import type { Booking, Lead } from "@prisma/client";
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

/**
 * One-page "card" PDF for a new website enquiry, attached to the owner's staff_new_enquiry
 * email so it reads like something worth opening rather than a plain line of text - a coloured
 * header band (brand indigo) over a clean body with the guest's details, purpose and message.
 */
export async function enquiryCardPdf(lead: Lead, purposeLabel: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const pageWidth = 420;
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const indigo = rgb(0x5b / 255, 0x5c / 255, 0xe2 / 255);
  const indigoDark = rgb(0x3f / 255, 0x3b / 255, 0xbf / 255);
  const ink = rgb(0.11, 0.08, 0.06);
  const muted = rgb(0.42, 0.38, 0.35);
  const white = rgb(1, 1, 1);
  const cardBg = rgb(0.98, 0.98, 1);
  const margin = 16;

  // Word-wrap the message first (fonts don't need a page) so the card is only as tall as it needs to be.
  const maxTextWidth = pageWidth - margin * 2 - 40;
  const messageLines: string[] = [];
  if (lead.message) {
    let line = "";
    for (const w of lead.message.split(/\s+/)) {
      const candidate = line ? `${line} ${w}` : w;
      if (regular.widthOfTextAtSize(candidate, 11) > maxTextWidth) {
        messageLines.push(line);
        line = w;
      } else {
        line = candidate;
      }
    }
    if (line) messageLines.push(line);
  }

  const headerHeight = 72;
  const fixedContentHeight = 22 + 34 + 20 + 24 + 14 + 14; // name + pill + phone + source + received + footer
  const messageHeight = lead.message ? 14 + messageLines.length * 15 + 10 : 0;
  const pageHeight = Math.max(360, margin * 2 + headerHeight + 36 + fixedContentHeight + messageHeight);
  const page = doc.addPage([pageWidth, pageHeight]);

  // Card body: a filled rect with a thin indigo border, inset from the page edge.
  page.drawRectangle({
    x: margin,
    y: margin,
    width: pageWidth - margin * 2,
    height: pageHeight - margin * 2,
    color: cardBg,
    borderColor: indigo,
    borderWidth: 1.5,
  });

  // Header band.
  page.drawRectangle({ x: margin, y: pageHeight - margin - headerHeight, width: pageWidth - margin * 2, height: headerHeight, color: indigo });
  page.drawText("THIRD SPACE", { x: margin + 20, y: pageHeight - margin - 32, size: 18, font: bold, color: white });
  page.drawText("New enquiry from the website", { x: margin + 20, y: pageHeight - margin - 52, size: 11, font: regular, color: white });

  const left = margin + 20;
  let y = pageHeight - margin - headerHeight - 36;
  function draw(text: string, { size = 11, font = regular, color = ink, gap = 18 }: { size?: number; font?: typeof regular; color?: typeof ink; gap?: number } = {}) {
    page.drawText(text, { x: left, y, size, font, color });
    y -= gap;
  }

  draw(lead.name, { size: 16, font: bold, gap: 22 });

  // Purpose pill.
  const pillText = purposeLabel;
  const pillWidth = bold.widthOfTextAtSize(pillText, 10) + 20;
  page.drawRectangle({ x: left, y: y - 14, width: pillWidth, height: 20, color: indigoDark });
  page.drawText(pillText, { x: left + 10, y: y - 9, size: 10, font: bold, color: white });
  y -= 34;

  draw(`Phone: ${lead.phone}`, { size: 12, gap: 20 });
  draw(`Source: ${lead.source}`, { size: 10, color: muted, gap: 24 });

  if (messageLines.length) {
    draw("Message", { size: 10, color: muted, gap: 14 });
    for (const line of messageLines) draw(line, { size: 11, gap: 15 });
    y -= 10;
  }

  const when = lead.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  draw(`Received ${when}`, { size: 9, color: muted, gap: 14 });
  draw(`Reply on WhatsApp or call ${contact.phone}`, { size: 9, color: muted, gap: 0 });

  const bytes = await doc.save();
  return Buffer.from(bytes);
}
