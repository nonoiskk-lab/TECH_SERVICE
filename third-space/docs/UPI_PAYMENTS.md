# UPI and QR payments (no payment gateway)

Status: built and tested (9 unit tests, 6 end-to-end tests). **Off until the owner supplies the UPI ID.** Live site: still pay-at-venue.

## How it works

1. The guest picks a slot and fills the form as usual. The pay button reads "Continue to UPI payment · ₹X" (X is the advance, 50% today).
2. The booking is created as `pending_payment` and the slot is held for **20 minutes** (`booking.upiPayMinutes`).
3. The confirmation page shows a **QR code** (the standard UPI payment link with the amount and the booking ID as note filled in), the **UPI ID** with a copy button, and an **"Open my UPI app"** button for phones.
4. After paying, the guest enters the **UPI transaction ID** (UTR) and presses "I have paid". The ID is checked for shape, can be used for **one booking only**, and the slot is then held for **12 hours** (`booking.upiVerifyHours`) so staff can check. **This does not confirm the booking.**
5. Admin sees a notice on the dashboard and a list "UPI payments to check" on **Admin → Payments**: booking, guest, expected amount, UTR, time sent, slot held until.
6. Staff open the bank or UPI app, find the transaction, check the amount, then press **Money received: confirm** (booking confirmed, advance recorded once, ticket appears for the guest) or **Not received** (booking cancelled, slot free).
7. If the guest never sends a transaction ID, the booking is cancelled and the slot released after 20 minutes; if staff never act, after 12 hours (the existing hourly cleanup).

## Turning it on (owner)

Set these in Vercel (Preview first, then Production when approved):

| Variable | Value |
|---|---|
| `PAYMENTS_MODE` | `upi` |
| `THIRD_SPACE_UPI_ID` | the venue's UPI ID, for example `name@bank` (it is public: it is shown to guests) |
| `THIRD_SPACE_UPI_NAME` | name shown in the guest's UPI app (default `THIRD SPACE`) |

Safety: if `PAYMENTS_MODE=upi` but the UPI ID is missing or invalid, the site stays in pay-at-venue mode instead of showing a payment that cannot work. If Razorpay keys are present, Razorpay wins.

## Rules for staff

- Confirm only when the money is **in the account** for the **same amount**. A screenshot or a transaction ID alone is not proof (they can be faked).
- Match the amount. If a different amount arrived, use **Confirm manually** on the booking page and record what was received.
- Check the time: the slot is held for 12 hours, so check at least twice a day, and before the slot starts.
- Refunds are manual (bank or UPI), then **Mark refund paid**. The "Refund via Razorpay" button is not shown for UPI payments.

## Limits (be aware)

- Nothing is automatic: every booking waits for a person. That costs staff time and makes the guest wait, so it suits low volume.
- A guest can type a wrong or someone else's transaction ID. The one-booking-per-ID rule and the staff check are the protection.
- Cards and net banking are **not** available in this mode (they need a payment gateway).
- GST invoices still need the owner's GSTIN (pending).

## Files

`src/lib/upi.ts`, `src/server/payments.ts` (UPI mode), `src/app/api/checkout/route.ts`, `src/app/api/checkout/upi-proof/route.ts`, `src/components/upi-pay.tsx`, `src/app/(site)/book/confirmation/[id]/page.tsx`, `src/server/admin/manage.ts` (confirm and reject actions), `src/app/admin/(panel)/payments/page.tsx`, tests `tests/upi.test.ts` and `e2e/upi.spec.ts`.
