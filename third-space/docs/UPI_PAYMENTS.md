# UPI and QR payments (no payment gateway)

Status: built and tested on the preview branch. **Production stays pay-at-venue until the owner sets `PAYMENTS_MODE=upi`** (the owner flips it; the code never does). The UPI ID defaults to the owner's own IDBI Bank account (`idb261200862796@idbi`, switched from Axis Bank 25 Dec 2026), so no UPI ID variable is needed. Razorpay is kept in the repository, untouched and off.

## What the guest sees

1. **Booking page, before paying:** "UPI only. Cards, net banking and wallets are not accepted yet." sits directly above the pay button, with the amount (50% advance by default, or the full amount if the guest picks "pay in full"). There is no card, net banking or wallet option anywhere.
2. **Pay screen** (after the button): the exact amount in large type with a copy button; a **QR code** (the standard UPI link with amount and the booking ID as note); **Open any UPI app**, plus direct buttons for **Google Pay, PhonePe, Paytm** (`tez://`, `phonepe://`, `paytmmp://` links with the same payee, amount and note); the **UPI ID** as text with a copy button; a **live countdown** for the pay window (`booking.upiPayMinutes`, 20 minutes) with the rule stated beforehand: "If we do not get your transaction ID within this time, your slot is released and the booking is cancelled."
3. **Transaction ID (UTR):** one field with "where do I find it" hints for each app. Wrong characters are flagged as the guest types; "too short" is flagged when they leave the field; the send button stays off until the ID looks right. Plain messages for: bad ID, ID already used on another booking, time ran out, booking no longer waiting for payment, and "you already have a payment waiting".
4. **After sending:** "Payment submitted, pending confirmation. Your booking is not confirmed yet." and "We will check and confirm within 12 hours" (`booking.upiVerifyHours`, not typed in by hand). The page only promises messages that can really go out: "a WhatsApp and an email" if both are connected, one of them if only one is, and an honest "our team sends messages by hand for now" if neither is. The slot is held for the 12 hours. The browser tab title does not say "confirmed" either.

## What staff do (Admin → Payments → "To verify")

Each row shows the booking, guest, expected amount, the UTR, when it was submitted and a **live time-left** counter (red under 2 hours), most urgent first. Two buttons:

- **Money received:** runs the **same `confirmPayment()` path** as every other payment (row lock, amount check, advance recorded once, hold deleted), then queues `booking_confirmed` and `payment_received` to the guest. Audited as `payment.upi_verified` with the staff member's name.
- **Not received:** frees the slot, marks the payment failed with the reason, cancels the booking and queues `upi_not_received` to the guest (it says they can message or call us with a screenshot). Audited as `payment.upi_rejected` with the staff member's name.

**Nothing else can confirm a UPI booking.** The browser confirm endpoint needs a gateway signature and UPI can never provide one; the scheduled job and reconciliation never confirm UPI (reconciliation skips every provider except Razorpay); the proof endpoint only records the UTR. `tests/upi-flow.test.ts` fails if any new code calls `confirmPayment()` from anywhere else, and `e2e/upi.spec.ts` proves the endpoints leave a submitted payment pending.

## Scheduled job (needs `CRON_SECRET` and a scheduler, see P0-2)

- A payment still not decided after `upiVerifyHours` (12 hours): the slot is released, the payment is marked failed ("Not verified within 12 hours..."), the booking is cancelled, the guest gets `upi_expired` and staff get an email alert (`staff_upi_released`, to `THIRD_SPACE_EMAIL`).
- After **half** the window (6 hours) with nobody deciding: one `staff_upi_alert` email to staff.
- **Today the cron is not effective in production:** `CRON_SECRET` is not set (every run is refused) and `vercel.json` runs once a day. Until the owner sets the secret and a 15-minute external scheduler exists, unverified payments are only released when staff press a button. /admin shows this as a red row.

## Anti-abuse

A guest who says "I paid" holds a slot for 12 hours. To stop one person parking many slots with made-up IDs: at most **1 unverified payment per phone number** and **3 per hashed IP** (`THIRD_SPACE_UPI_MAX_UNVERIFIED`, `THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP`; the IP default was raised from 1 to 3 on the owner's instruction, 4 Dec 2026). This cap is about parked slots, not server load: request volume is limited separately by `rateLimit()` (for example 15 checkouts and 12 transaction-ID submissions per IP per 10 minutes, 10 OTP sends per hour). It is checked when the booking is created and again before a submitted ID extends the hold. Every refusal is written to the audit log (`payment.upi_hold_refused`: stage, which limit, last 4 digits of the phone, the IP hash; never the raw IP or the full phone). The hashed IP is stored in `booking.utm._ip` (no schema change). **Risk:** many phones on one mobile carrier can share an IP, so a real guest may be refused by the IP limit; raise `..._PER_IP` if it happens. A payment with no transaction ID yet does not count (it expires by itself after 20 minutes).

## Cancellations and refunds (manual)

UPI has no refund API. When a UPI-paid booking is cancelled with a refund due (tiers in `refundTiers`: 90% three days or more before, 50% between 24 hours and 3 days, 0% after), the booking goes to `refund_pending` and a refund record is created with status **`manual_pending`**. It shows under **Admin → Payments → Refunds to pay out** with the amount, guest name, phone and email. Staff send the money from their own UPI app, type **their own UPI transaction ID** for that refund (it must look like one, and can be used once) and press **Mark refund paid**; the guest is told (`refund_sent`). The guest is told up front, honestly, that UPI refunds are sent by hand "within N days" (`booking.manualRefundDays` = 3, confirmed by the owner on 4 Dec 2026) to the UPI ID they give us on WhatsApp. The gateway refund path never runs for UPI and never throws `UPI_REFUNDS_ARE_MANUAL` into a screen. A guest cannot cancel online while staff are still checking their payment (that would lose track of real money); they are asked to message us.

## Reports

Admin → Reports: "UPI: submitted by guests vs confirmed by staff", per day for 30 days (submitted = a UTR was sent, confirmed = a staff tick, refused or timed out), plus the amount waiting now. Reconciliation against Razorpay is a no-op in UPI mode; the only check is the staff confirmation, so compare the confirmed figure with the bank statement weekly.

## Turning it on (owner): see docs/PROGRESS.md for the exact list

| Variable | Where | Value |
|---|---|---|
| `PAYMENTS_MODE` | Preview, then Production | `upi` |
| `THIRD_SPACE_UPI_ID` | optional | only to use a different UPI ID (default: the one in the venue's QR) |
| `THIRD_SPACE_UPI_NAME` | optional | default `LovBites Hospitality Group` (the bank account name) |
| `THIRD_SPACE_UPI_QR` | optional | a different printed BharatQR payload (default: the venue's Axis Bank QR) |

**Safety:** `src/lib/env-check.ts` runs when the server starts. With `PAYMENTS_MODE=upi` and an invalid `THIRD_SPACE_UPI_ID`, a production server **refuses to start** with a message naming `THIRD_SPACE_UPI_ID` and a masked value, and /admin shows the red row "UPI NOT configured". (The old behaviour, a silent fall back to pay-at-venue, still exists inside `paymentMode()` as a last resort, but boot can no longer reach it.) A typo in `PAYMENTS_MODE`, or half a Razorpay key pair, stops a production boot the same way. Kill switch: `ENV_CHECK_ENFORCE=off` (logs instead of stopping). A real UPI ID on a Preview means real guests could pay a real person: use the real venue ID only when you intend to test with real money.

## Rules for staff

- Confirm only when the money is **in the account** for the **same amount**. A screenshot or a transaction ID alone is not proof.
- If a different amount arrived, use **Confirm manually** on the booking page and record what was received.
- Check at least twice a day and before the slot starts: unverified payments are released after 12 hours.

## Limits

- Nothing is automatic: every booking waits for a person. That suits low volume.
- Cards, net banking and wallets are **not** available in this mode (they need a gateway). Razorpay KYC is in progress; when live keys exist the switch is configuration only (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`).
- **GST invoice: TODO(owner), parked by the owner for now.** The existing booking receipt stays. THIRD SPACE works under Lovebites, so the invoice will carry Lovebites' name and GSTIN. Still needed from the owner/CA: Lovebites' legal name, GSTIN, registered address and state, SAC code and rate, and whether an invoice is issued on every booking or on request. Nothing was invented.
- The policy pages say refunds "go back to the original payment method". That is not true for UPI (manual). The policy text is the advocate's, so it was not edited: **TODO(owner/advocate)**.
- WhatsApp messages need approved templates for the new kinds (`upi_not_received`, `upi_expired`, `refund_sent`); until then they wait in Admin → Messages (email works as soon as Resend is set).

## Files

`src/lib/env-check.ts`, `src/instrumentation.ts`, `src/lib/upi.ts`, `src/server/payments.ts`, `src/server/upi-guard.ts`, `src/server/upi-release.ts`, `src/server/manual-refund.ts`, `src/server/notify.ts`, `src/app/api/checkout/route.ts`, `src/app/api/checkout/upi-proof/route.ts`, `src/app/api/cron/run/route.ts`, `src/components/upi-pay.tsx`, `src/components/admin/time-left.tsx`, `src/app/(site)/book/confirmation/[id]/page.tsx`, `src/server/admin/manage.ts`, `src/app/admin/(panel)/payments/page.tsx`, `src/app/admin/(panel)/reports/page.tsx`, tests `tests/env-check.test.ts`, `tests/upi.test.ts`, `tests/upi-flow.test.ts`, `e2e/upi.spec.ts`.

## UPI or cash: the guest chooses (owner, 12 Dec 2026)
In UPI mode (`PAYMENTS_MODE=upi`; the UPI ID defaults to the venue QR's) the booking page asks **"How do you want to pay?"** with three options:
1. **UPI: pay {advance}% now, rest at the venue** (default),
2. **UPI: pay the full amount now**,
3. **Cash at the venue: pay the full amount on the day.**

Choosing cash confirms the booking at once (no UPI screen, no transaction ID), and records a `venue` payment of the full total as `pending`, exactly like pay-at-venue mode. Cards, net banking and wallets are not offered. The server accepts `payPlan: "venue"` only in UPI mode; with an online gateway (Razorpay or the mock) it answers `400 PAY_PLAN_NOT_AVAILABLE`, so the advance stays required there.

Without `PAYMENTS_MODE=upi` (today's production) the site stays in pay-at-venue mode: every booking is cash at the venue and no choice is shown.

Trade-off to know: a cash booking holds a slot with no money paid. The per-phone and per-IP limits apply only to unverified UPI payments, not to cash bookings.

## The venue's printed QR, thank-you popup and guest message (owner, 12 Dec 2026)
- **QR:** the pay screen shows the venue's own Axis Bank BharatQR exactly as printed (`contact.upiQr`), after checking its CRC and that its UPI ID equals `contact.upiId` (`bharatQrUpiId` in `src/lib/upi.ts`). If either check fails, the generated UPI QR (amount filled in) is shown instead. The static QR carries no amount, so the screen asks the guest to type the exact amount; the "Pay ₹… in a UPI app" button and the app buttons still fill it in. "Save QR to gallery" downloads the same QR as a PNG.
- **Popup:** after a transaction ID is accepted, a 😊 thank-you dialog (`data-testid="upi-thanks"`) names the guest, the booking and the amount, says staff confirm within `booking.upiVerifyHours`, and states honestly whether the WhatsApp message goes out now (provider connected) or is sent by our team.
- **Message:** `/api/checkout/upi-proof` queues `payment_submitted` for the guest (WhatsApp and email). Delivered at once only when a provider is connected; otherwise staff send it from Admin → Notifications.
