import type { Metadata } from "next";
import Link from "next/link";
import { getPackage } from "@/config/packages";
import { getDict } from "@/lib/locale";
import { tl } from "@/i18n";
import { getBookingForGuest } from "@/server/slots";
import { formatINR } from "@/lib/pricing";
import { istTimeLabel, toIstIso } from "@/server/slots/time";
import { PageHeader, Section } from "@/components/ui";
import { TicketQr } from "@/components/ticket-qr";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/server/db";
import { contact, siteUrl } from "@/config/site";
import { UpiPay } from "@/components/upi-pay";
import { paymentMode } from "@/server/payments";
import { bharatQrMcc, bharatQrTxnRef, bharatQrUpiId, bharatQrWithAmount, upiAppLinks, upiUri } from "@/lib/upi";
import { providerStatus } from "@/server/notify";
import { booking as bookingCfg } from "@/config/site";

export async function generateMetadata({ params, searchParams }: PageProps<"/book/confirmation/[id]">): Promise<Metadata> {
  const { t } = await getDict();
  // The tab title must not say "confirmed" while a payment is still waiting for staff.
  const b = await getBookingForGuest((await params).id, String((await searchParams).t ?? ""));
  const confirmed = !!b && ["confirmed", "checked_in", "in_progress", "completed"].includes(b.status);
  return { title: confirmed ? t.confirmation.metaTitle : t.confirmation.metaTitlePending, robots: { index: false, follow: false } };
}

export default async function ConfirmationPage({ params, searchParams }: PageProps<"/book/confirmation/[id]">) {
  const { t, locale } = await getDict();
  const { id } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : "";
  const b = await getBookingForGuest(id, token);
  if (!b) {
    return (
      <Section>
        <p className="ts-card p-6" data-testid="booking-not-found">
          {t.confirmation.notFound}
        </p>
      </Section>
    );
  }
  const pkg = getPackage(b.packageId);
  // Say only what is true: which confirmation messages were actually delivered.
  const delivered = new Set(
    (
      await db.notification.findMany({
        where: { bookingId: b.id, status: "sent", kind: { in: ["booking_confirmed", "payment_received"] } },
        select: { channel: true },
      })
    ).map((n) => n.channel),
  );
  const showTicket = ["confirmed", "checked_in", "in_progress"].includes(b.status);
  // UPI mode: a booking still waiting for payment shows the QR code, the UPI ID and the transaction-ID form.
  const upiPayment =
    b.status === "pending_payment" && paymentMode() === "upi"
      ? await db.payment.findFirst({ where: { bookingId: b.id, provider: "upi", kind: { not: "refund" }, status: { in: ["created", "pending"] } } })
      : null;
  const upiHold = upiPayment && b.holdId ? await db.hold.findUnique({ where: { id: b.holdId } }) : null;
  const upiHoldLabel = upiHold
    ? upiHold.expiresAt.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })
    : "";
  const prov = providerStatus();
  const u = t.confirmation.upi;
  // The owner's printed bank QR is shown exactly as issued, but only if it really pays the same UPI ID this page names.
  const qrVpa = contact.upiQr ? bharatQrUpiId(contact.upiQr) : null;
  const merchantQr = qrVpa && qrVpa.toLowerCase() === contact.upiId.toLowerCase() ? contact.upiQr : null;
  const payeeName = contact.upiName;
  const mc = merchantQr ? bharatQrMcc(merchantQr) : null;
  const tr = merchantQr ? bharatQrTxnRef(merchantQr) : null;
  const guestFirstName = b.guestName.trim().split(/\s+/)[0] ?? "";
  const guestPhoneLabel = b.guestPhone.replace(/^\+?91(?=\d{10}$)/, "+91 ");
  // Promise only the messages that can really go out.
  const upiDelivery = prov.whatsapp && prov.email ? u.deliveryBoth : prov.whatsapp ? u.deliveryWhatsApp : prov.email ? u.deliveryEmail : u.deliveryNone;
  const day = new Date(b.start).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <>
      {/* Paying by UPI: no big banner, so the amount and the QR are on the first screen. */}
      {!upiPayment && <PageHeader title={t.confirmation.title} />}
      <Section>
        <div className={`ts-card ts-glow max-w-xl ${upiPayment ? "p-4" : "p-6"}`}>
          {upiPayment ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="t-h3">{t.confirmation.upi.title}</h1>
                <p className="text-sm text-muted">
                  {t.confirmation.idLabel}:{" "}
                  <span className="font-bold text-accent" data-testid="booking-id">
                    {b.id}
                  </span>
                </p>
              </div>
              <StatusBadge status={b.status} label={t.myBooking.statusLabels[b.status as keyof typeof t.myBooking.statusLabels] ?? b.status} />
            </div>
          ) : (
            <>
              <p className="text-sm text-muted">{t.confirmation.idLabel}</p>
              <p className="font-heading text-3xl font-extrabold tracking-wider text-accent" data-testid="booking-id">
                {b.id}
              </p>
              <p className="mt-2">
                <StatusBadge status={b.status} label={t.myBooking.statusLabels[b.status as keyof typeof t.myBooking.statusLabels] ?? b.status} />
              </p>
            </>
          )}
          {!upiPayment && (
            <p className="mt-2 text-sm text-muted" data-testid="delivery-note">
              {delivered.has("whatsapp") ? t.confirmation.sentWhatsApp : delivered.has("email") ? t.confirmation.sentEmail : t.confirmation.notSentYet}
            </p>
          )}
          {upiPayment && upiHold && (
            <UpiPay
              bookingId={b.id}
              token={token}
              uri={upiUri({ vpa: contact.upiId, name: contact.upiName, amountPaise: upiPayment.amount, note: b.id, mc, tr })}
              appLinks={upiAppLinks(upiUri({ vpa: contact.upiId, name: contact.upiName, amountPaise: upiPayment.amount, note: b.id, mc, tr }))}
              vpa={contact.upiId}
              merchantQr={merchantQr}
              amountQr={merchantQr ? bharatQrWithAmount(merchantQr, upiPayment.amount) : null}
              payeeName={payeeName}
              guestFirstName={guestFirstName}
              guestPhone={guestPhoneLabel}
              messageAuto={prov.whatsapp}
              amountLabel={formatINR(upiPayment.amount)}
              amountPaise={upiPayment.amount}
              note={b.id}
              holdUntilIso={upiHold.expiresAt.toISOString()}
              holdUntilLabel={upiHoldLabel}
              verifyHours={bookingCfg.upiVerifyHours}
              delivery={upiDelivery}
              supportPhone={contact.phone}
              submittedUtr={upiPayment.status === "pending" ? (upiPayment.paymentId ?? "").replace(/^upi:/, "") : null}
              labels={u}
            />
          )}
          {showTicket && (
            <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-line bg-raised p-5 text-center" data-testid="ticket">
              <h3 className="t-h3">{t.confirmation.ticketTitle}</h3>
              <TicketQr value={`${siteUrl()}/staff/${b.id}`} label={t.confirmation.ticketAlt.replace("{id}", b.id)} />
              <p className="text-sm text-muted">{t.confirmation.ticketHelp}</p>
            </div>
          )}
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t.confirmation.package}</dt>
              <dd>
                {pkg ? tl(pkg.name, locale) : b.packageId}
                {b.titleName ? ` · ${b.titleName}` : ""}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t.confirmation.when}</dt>
              <dd>
                {day}, {istTimeLabel(toIstIso(b.start))}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t.confirmation.guests}</dt>
              <dd>{b.guestCount}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t.confirmation.paid}</dt>
              <dd>{formatINR(b.advancePaid)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t.confirmation.due}</dt>
              <dd>{formatINR(b.balanceDue)}</dd>
            </div>
          </dl>
          <p className="mt-6 text-sm">{t.confirmation.bringId}</p>
          {b.acceptance && (
            <div className="mt-6 rounded-xl border border-line p-4 text-sm" data-testid="acceptance-summary">
              <p className="font-semibold">{t.confirmation.acceptedTitle}</p>
              <p className="mt-1 text-muted">{t.confirmation.acceptedText.replace("{version}", b.acceptance.policyPackVersion)}</p>
              <a
                href={`/book/confirmation/${b.id}/declaration?t=${token}`}
                className="ts-btn ts-btn-ghost mt-3 text-sm"
                data-testid="download-declaration"
                download
              >
                {t.confirmation.download}
              </a>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`/my-booking/${b.id}?t=${token}`} className="ts-btn ts-btn-primary" data-testid="manage-booking">
              {t.nav.myBooking} · {t.myBooking.receipt}
            </Link>
            <Link href="/" className="ts-btn ts-btn-ghost">
              {t.confirmation.home}
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
