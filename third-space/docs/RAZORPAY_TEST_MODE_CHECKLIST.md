# Razorpay: test-mode checklist (do this once, before any live key)

Goal: prove, with Razorpay's own **test mode**, what the automated tests can only prove against a local stand-in. Nobody's money moves in test mode. Never paste a key or secret into chat, a commit, a document or a screenshot.

## What is already proven (automated, no keys)

- 11 unit tests make real HTTP calls from the Razorpay adapter to a local stand-in (`tests/stubs/razorpay-stub.mjs`): order in paise and INR, Basic auth, signature check, read-back and capture of an authorised payment for exactly the ordered amount, refund idempotency, error mapping, and the rule that the API address can only be redirected to localhost and never on a Vercel production deployment.
- 6 end-to-end tests (`e2e/razorpay.spec.ts`) run the whole guest flow in Razorpay mode: paid, authorised-then-captured, window closed, wrong amount, failed payment, and the webhook chain `payment.authorized` then `payment.captured`.
- Earlier tests: signature, duplicate webhook events, ten simultaneous confirmations, reconciliation, refund limits.

## What only test mode can prove

Razorpay accepts our field names and headers, its checkout window opens with our options, and its real webhook payloads match what we read.

## Steps

1. **Account.** Create or open the Razorpay account and switch the dashboard to **Test Mode**.
2. **Keys.** Settings → API Keys → Generate **Test** Key. You get a Key ID and a Key Secret (shown once).
3. **Vercel (Preview environment first).** Add these variables to the Preview environment only, never to Production yet:
   - `RAZORPAY_KEY_ID` (starts with `rzp_test_`)
   - `RAZORPAY_KEY_SECRET`
   - `RAZORPAY_WEBHOOK_SECRET` (any long random string you choose; use the same one in step 4)
   - leave `PAYMENTS_MODE` unset (keys switch the site to Razorpay mode)
4. **Webhook.** Settings → Webhooks → Add: URL `https://<the preview or domain>/api/webhooks/razorpay`, the secret from step 3, and these events: `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`.
5. **Capture setting.** Settings → Payment Capture: automatic is simplest. The app also captures authorised payments itself, so either works.
6. **Redeploy** the preview so the variables apply. In the admin dashboard "Go-live readiness", "Razorpay keys" and "Razorpay webhook" should read OK.
7. **Run these cases** on the preview (use Razorpay's current test data page for card, UPI and net-banking values):

| # | Case | Expected |
|---|---|---|
| 1 | Pay with a test card or UPI "success" | Confirmation page with booking ID. Booking `confirmed`, advance recorded once, balance correct. Admin Payments shows `captured`. |
| 2 | Pay with a test "failure" | Message shown, booking stays `pending_payment`, slot released after the hold. |
| 3 | Close the Razorpay window | "Payment was not completed", hold still running, no booking confirmed. |
| 4 | Pay, then close the confirmation tab before it loads | Within a minute the webhook confirms the booking (check My Booking). |
| 5 | Resend the same webhook from the Razorpay dashboard | No second advance, no second message. |
| 6 | Cancel a confirmed booking in admin, press "Refund via Razorpay" | Refund shows `processed` in Razorpay, booking `refunded`, amount in paise matches the tier. Press it twice: still one refund. |
| 7 | Run the reconciliation job (`/api/cron/run` with `CRON_SECRET`) | A paid-but-unconfirmed order is recovered; nothing else changes. |
| 8 | Look at Razorpay → Payments | Amounts equal the booking advance exactly. |

8. **Only if all 8 pass:** repeat steps 2 to 4 in the **Production** environment with **live** keys, make one real small booking, refund it, and keep the first week's payments under daily review.

## If something differs

Do not edit the tests to match. Note the field or event that differs, fix the adapter (`src/server/payments.ts`) or the webhook (`src/app/api/webhooks/razorpay/route.ts`), and update the stand-in (`tests/stubs/razorpay-stub.mjs`) to match Razorpay's real behaviour.

## Safety switches

- No keys means pay-at-venue mode: the site never pretends to take money.
- `RAZORPAY_API_BASE` is for tests only and is ignored for anything except localhost.
- Mock refunds are refused in production.
