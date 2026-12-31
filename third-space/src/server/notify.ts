import { paiseToInput as rupees } from "@/lib/money";
import "server-only";
import { after } from "next/server";
import type { Booking } from "@prisma/client";
import { getPackage } from "@/config/packages";
import { booking as bookingCfg, contact, siteUrl } from "@/config/site";
import { db } from "@/server/db";
import { istTimeLabel, toIstIso } from "@/server/slots/time";
import { bookingTicketPdf } from "@/server/ticket";

/** A plain `fetch` with no signal can hang indefinitely on a stalled provider; every call here bounds it. */
const PROVIDER_TIMEOUT_MS = 8000;

/**
 * Customer notifications (WhatsApp + email).
 *
 * Every message is written to the Notification outbox first, then sent at
 * once if a provider is configured:
 *  - WhatsApp Business Cloud API: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID and
 *    one approved template per kind (WHATSAPP_TEMPLATE_<KIND>, e.g.
 *    WHATSAPP_TEMPLATE_BOOKING_CONFIRMED). Business-initiated WhatsApp messages
 *    must use approved templates; the body text below is what each template
 *    should say, with {{1}} = name, {{2}} = booking ID, {{3}} = when, {{4}} = link.
 *    Owner alerts (STAFF_KINDS below) use a one-variable template instead:
 *    {{1}} = the whole message.
 *  - Email via Resend: RESEND_API_KEY, EMAIL_FROM. The booking_confirmed and owner_new_booking
 *    emails (TICKET_KINDS below) carry a one-page PDF booking ticket as an attachment
 *    (see @/server/ticket) — same details as the message body, plus a check-in QR.
 * Without a provider the message stays "queued" and staff send it from
 * /admin/notifications with one tap.
 */
export type NotifyKind =
  | "enquiry_received"
  | "booking_confirmed"
  | "payment_received"
  | "payment_pending"
  | "payment_issue"
  | "reminder_24h"
  | "reminder_2h"
  | "rescheduled"
  | "cancelled"
  | "recording_ready"
  | "feedback_request"
  /** UPI: the guest says they paid and sent the transaction ID; staff still have to see the money. */
  | "payment_submitted"
  /** UPI: staff looked and the money is not in the account; slot released. */
  | "upi_not_received"
  /** UPI: nobody could verify the payment inside the window; slot released. */
  | "upi_expired"
  /** UPI: a manual refund was paid out by staff. */
  | "refund_sent"
  /** Owner alert: a guest booking was just confirmed. Sent to the owner's own WhatsApp and email, alongside the guest's own booking_confirmed message. */
  | "owner_new_booking";

/** Kinds meant for the owner/venue team, not the guest. WhatsApp for these uses a one-variable template (the whole message), not the guest layout. */
const STAFF_KINDS = new Set<string>(["staff_upi_submitted", "staff_upi_alert", "staff_upi_released", "staff_new_enquiry", "owner_new_booking"]);

export type MessageExtra = { link?: string; utr?: string; amount?: number; refundUtr?: string };

function when(b: Booking) {
  const day = b.start.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  return `${day}, ${istTimeLabel(toIstIso(b.start))}`;
}

export function manageLink(b: Booking) {
  return `${siteUrl()}/my-booking/${b.id}?t=${b.accessToken}`;
}

/** Private link to the 1-minute feedback form for this booking. */
export function feedbackLink(b: Booking) {
  return `${siteUrl()}/feedback/${b.id}?t=${b.accessToken}`;
}

export function messageFor(kind: NotifyKind, b: Booking, extra: MessageExtra = {}) {
  const pkg = getPackage(b.packageId)?.name.en ?? b.packageName ?? b.packageId;
  const link = extra.link ?? manageLink(b);
  const head = `THIRD SPACE: Hi ${b.guestName.split(" ")[0]},`;
  const lines: Record<NotifyKind, string[]> = {
    enquiry_received: [head, "we got your enquiry and will reply on WhatsApp soon."],
    booking_confirmed: [
      head,
      `your booking ${b.id} is confirmed.`,
      `${pkg}, ${when(b)}, ${b.guestCount} guest(s).`,
      b.advancePaid > 0 ? `Paid: Rs ${rupees(b.advancePaid)}. Pay at venue: Rs ${rupees(b.balanceDue)}.` : `Pay at venue: Rs ${rupees(b.balanceDue)}.`,
      "18+ only. Every guest brings a government photo ID.",
      `Manage your booking: ${link}`,
      contact.addressLine ? `Address: ${contact.fullAddress}` : "",
    ],
    payment_received: [head, `we received Rs ${rupees(b.advancePaid)} for booking ${b.id} (${pkg}, ${when(b)}).`, `Balance at venue: Rs ${rupees(b.balanceDue)}.`, `Details: ${link}`],
    payment_submitted: [
      head,
      `thank you! We got your UPI payment details for booking ${b.id}${extra.amount ? `: Rs ${rupees(extra.amount)}` : ""}${extra.utr ? ` (transaction ID ${extra.utr})` : ""}.`,
      `We will confirm your booking as soon as we see the money in our account, within ${bookingCfg.upiVerifyHours} hours. Your slot (${pkg}, ${when(b)}) is held for you until then.`,
      `Details: ${link}`,
    ],
    payment_pending: [head, `your booking ${b.id} is waiting for payment. Finish paying to keep the slot, or it will be released.`, `Details: ${link}`],
    payment_issue: [head, `we received your payment for ${b.id}, but the slot was taken before it completed. We will refund you in full or move you to another slot. We will call you shortly.`],
    reminder_24h: [head, `reminder: ${pkg} tomorrow, ${when(b)}. Please arrive 10 minutes early with a photo ID for every guest.`, `Details: ${link}`],
    reminder_2h: [head, `see you in about 2 hours: ${pkg}, ${when(b)}.`, contact.mapUrl ? `Directions: ${contact.mapUrl}` : ""],
    rescheduled: [head, `your booking ${b.id} is moved to ${when(b)}.`, `Details: ${link}`],
    cancelled: [
      head,
      `your booking ${b.id} (${when(b)}) is cancelled.`,
      b.refundAmount
        ? b.paymentProvider === "upi"
          ? `Refund: Rs ${rupees(b.refundAmount)}. UPI refunds are sent by our team by hand, not automatically. We will send it within ${bookingCfg.manualRefundDays} days to the UPI ID you tell us: reply on WhatsApp ${contact.whatsapp} with it.`
          : `Refund: Rs ${rupees(b.refundAmount)}, processed to your original payment method.`
        : "",
      `Details: ${link}`,
    ],
    upi_not_received: [
      head,
      `we checked our account and could not find your UPI payment${extra.amount ? ` of Rs ${rupees(extra.amount)}` : ""} for booking ${b.id}${extra.utr ? ` (transaction ID ${extra.utr})` : ""}. The slot (${when(b)}) is released and the booking is cancelled.`,
      `If you did pay, please message us on WhatsApp ${contact.whatsapp} or call ${contact.phone} with a screenshot of the payment and we will check again and sort it out.`,
    ],
    upi_expired: [
      head,
      `we could not confirm your UPI payment for booking ${b.id} within ${bookingCfg.upiVerifyHours} hours, so the slot (${when(b)}) is released and the booking is cancelled.`,
      `If money left your account${extra.utr ? ` (transaction ID ${extra.utr})` : ""}, message us on WhatsApp ${contact.whatsapp} or call ${contact.phone} and we will check it and either rebook you or refund you.`,
    ],
    refund_sent: [head, `we sent your refund of Rs ${rupees(extra.amount ?? b.refundAmount ?? 0)} for booking ${b.id} by UPI${extra.refundUtr ? ` (reference ${extra.refundUtr})` : ""}. Banks can take a little time to show it.`],
    recording_ready: [head, `your recording from ${when(b)} is ready. Download it here (private link): ${link}`],
    feedback_request: [head, "thank you for visiting THIRD SPACE. How was it? Rate your visit in one minute:", feedbackLink(b)],
    owner_new_booking: [
      "THIRD SPACE: New booking!",
      `${b.guestName} · ${b.guestPhone} · ${b.guestEmail}`,
      `${pkg}, ${when(b)}, ${b.guestCount} guest(s).`,
      `Total Rs ${rupees(b.total)}. Paid: Rs ${rupees(b.advancePaid)}. Due at venue: Rs ${rupees(b.balanceDue)}.`,
      b.specialRequests ? `Special requests: ${b.specialRequests}` : "",
      `Booking ${b.id}: ${siteUrl()}/admin/bookings/${b.id}`,
    ],
  };
  return lines[kind].filter(Boolean).join("\n");
}

async function sendWhatsApp(kind: NotifyKind, to: string, b: Booking | null, body: string): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.WHATSAPP_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const template = process.env[`WHATSAPP_TEMPLATE_${kind.toUpperCase()}`]?.trim();
  if (!token || !phoneId || !template) return { ok: false, error: "not_configured" };
  const params = b && !STAFF_KINDS.has(kind) ? [b.guestName.split(" ")[0], b.id, when(b), kind === "feedback_request" ? feedbackLink(b) : manageLink(b)] : [body.slice(0, 900)];
  const r = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: `91${to.replace(/\D/g, "").slice(-10)}`,
      type: "template",
      template: { name: template, language: { code: process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "en" }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] },
    }),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response);
  return r.ok ? { ok: true } : { ok: false, error: `whatsapp_${r.status}: ${(await r.text()).slice(0, 200)}` };
}

async function sendEmail(to: string, subject: string, body: string, attachment?: { filename: string; content: Buffer }): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) return { ok: false, error: "not_configured" };
  const payload: Record<string, unknown> = { from, to, subject, text: body };
  if (attachment) payload.attachments = [{ filename: attachment.filename, content: attachment.content.toString("base64") }];
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response);
  return r.ok ? { ok: true } : { ok: false, error: `email_${r.status}: ${(await r.text()).slice(0, 200)}` };
}

/** Kinds whose email carries the booking ticket PDF: the guest's own confirmation and the owner's copy of it. */
const TICKET_KINDS = new Set<string>(["booking_confirmed", "owner_new_booking"]);

const SUBJECTS: Record<string, string> = {
  password_reset: "Reset your password",
  enquiry_received: "We got your enquiry",
  booking_confirmed: "Booking confirmed",
  payment_received: "Payment received",
  payment_submitted: "We got your payment details",
  payment_pending: "Finish your payment",
  payment_issue: "About your payment",
  reminder_24h: "See you tomorrow",
  reminder_2h: "See you soon",
  rescheduled: "Booking rescheduled",
  cancelled: "Booking cancelled",
  recording_ready: "Your recording is ready",
  feedback_request: "How was your visit?",
  upi_not_received: "We could not find your UPI payment",
  upi_expired: "Your UPI payment could not be confirmed in time",
  refund_sent: "Your refund was sent",
  staff_upi_submitted: "New UPI payment to check",
  staff_upi_alert: "UPI payment waiting too long to be checked",
  staff_upi_released: "UPI booking released: payment not verified in time",
  staff_new_enquiry: "New enquiry received",
  owner_new_booking: "New booking received",
};

/** Try to deliver one outbox row now. */
export async function deliver(id: string) {
  const n = await db.notification.findUnique({ where: { id }, include: { booking: true } });
  if (!n || n.status !== "queued" || n.sendAfter > new Date()) return;
  let r: { ok: boolean; error?: string };
  if (n.channel === "whatsapp") {
    r = await sendWhatsApp(n.kind as NotifyKind, n.to, n.booking, n.body);
  } else {
    const attachment = n.booking && TICKET_KINDS.has(n.kind) ? { filename: `THIRD-SPACE-Ticket-${n.booking.id}.pdf`, content: await bookingTicketPdf(n.booking) } : undefined;
    r = await sendEmail(n.to, `THIRD SPACE: ${SUBJECTS[n.kind] ?? "Update"}`, n.body, attachment);
  }
  if (r.ok) await db.notification.update({ where: { id }, data: { status: "sent", sentAt: new Date(), error: null } });
  else if (r.error !== "not_configured") await db.notification.update({ where: { id }, data: { error: r.error } });
}

/** Queue WhatsApp + email for a booking event and try to send them at once. */
export async function notifyBooking(bookingId: string, kind: NotifyKind, opts: { sendAfter?: Date } & MessageExtra = {}) {
  const b = await db.booking.findUnique({ where: { id: bookingId } });
  if (!b) return;
  const body = messageFor(kind, b, { link: opts.link, utr: opts.utr, amount: opts.amount, refundUtr: opts.refundUtr });
  const sendAfter = opts.sendAfter ?? new Date();
  const rows = await db.$transaction([
    db.notification.create({ data: { bookingId, kind, channel: "whatsapp", to: b.guestPhone, body, sendAfter } }),
    db.notification.create({ data: { bookingId, kind, channel: "email", to: b.guestEmail, body, sendAfter } }),
  ]);
  if (sendAfter <= new Date()) for (const r of rows) await deliver(r.id).catch(() => undefined);
  if (kind === "booking_confirmed") await notifyOwnerNewBooking(b).catch(() => undefined);
}

/**
 * Owner alert: fires once, the moment a guest's own booking_confirmed message is queued (see
 * notifyBooking above), so the owner hears about a new booking at the same time the guest does.
 * Sent to the owner's own WhatsApp (contact.whatsapp) and email (contact.email), full booking
 * and customer details in the body — see the owner_new_booking case in messageFor.
 */
export async function notifyOwnerNewBooking(b: Booking) {
  const body = messageFor("owner_new_booking", b);
  // Stored as bare digits, same as guestPhone, so the admin page's "Open WhatsApp" link (which prepends "91" itself) still works.
  const ownerPhone = contact.whatsapp.replace(/\D/g, "").slice(-10);
  const rows = await db.$transaction([
    db.notification.create({ data: { bookingId: b.id, kind: "owner_new_booking", channel: "whatsapp", to: ownerPhone, body } }),
    db.notification.create({ data: { bookingId: b.id, kind: "owner_new_booking", channel: "email", to: contact.email, body } }),
  ]);
  for (const r of rows) await deliver(r.id).catch(() => undefined);
}

/**
 * Account email that is not about a booking (password reset). Queued in the outbox, sent if email is
 * configured. Delivery runs in `after()`, once the response has gone out, not before: the caller
 * (forgot-password) always returns the same generic message whether or not the login matches an
 * account, and awaiting a live send here would make a real account's request measurably slower than a
 * nonexistent one's - leaking by timing exactly what that identical message is meant to hide.
 */
export async function queueAccountEmail(to: string, kind: "password_reset", body: string) {
  const row = await db.notification.create({ data: { kind, channel: "email", to, body } });
  after(() => deliver(row.id).catch(() => undefined));
}

/**
 * Alert for the venue team (email to the business address; also shown in /admin). Written to the outbox like every message, so it is
 * never lost: it goes out when an email provider is connected, and is visible under Messages until then.
 */
export async function notifyStaff(
  kind: "staff_upi_submitted" | "staff_upi_alert" | "staff_upi_released" | "staff_new_enquiry",
  body: string,
  bookingId?: string,
  attachment?: { filename: string; content: Buffer },
) {
  const row = await db.notification.create({ data: { kind, channel: "email", to: contact.email, body: `THIRD SPACE staff alert:\n${body}`, bookingId } });
  if (!attachment) return void (await deliver(row.id).catch(() => undefined));
  // No Notification column links a row to a Lead (unlike bookingId for a booking), so an attachment
  // generated by the caller - the enquiry card PDF - is sent directly here instead of through deliver()'s
  // own booking-keyed TICKET_KINDS lookup, while still updating the same outbox row the admin panel reads.
  const r = await sendEmail(row.to, `THIRD SPACE: ${SUBJECTS[kind] ?? "Update"}`, row.body, attachment);
  if (r.ok) await db.notification.update({ where: { id: row.id }, data: { status: "sent", sentAt: new Date(), error: null } });
  else if (r.error !== "not_configured") await db.notification.update({ where: { id: row.id }, data: { error: r.error } });
}

/** Enquiry acknowledgement (no booking). */
export async function notifyEnquiry(phone: string, name: string) {
  const body = `THIRD SPACE: Hi ${name.split(" ")[0]}, we got your enquiry and will reply on WhatsApp soon.`;
  const row = await db.notification.create({ data: { kind: "enquiry_received", channel: "whatsapp", to: phone, body } });
  await deliver(row.id).catch(() => undefined);
}

/** Provider status for the admin readiness panel. */
export function providerStatus() {
  return {
    whatsapp: !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    email: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
  };
}
