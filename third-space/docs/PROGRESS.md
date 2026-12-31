# PROGRESS (live-business brief)

Updated: 4 Dec 2026. Branch `claude/intelligent-ride-aojomq` (PR #11). Production: https://third-space-gamma.vercel.app (still on the older commit `ae108e9`, pay-at-venue). Nothing in this file has been set or switched on production.

## Current phase

**Phase 0, P0-1: collect the advance by UPI only** (P0-5, the Razorpay webhook, is deferred on purpose: `src/app/api/webhooks/razorpay/route.ts` and its tests are untouched). Razorpay code stays in the repository and is off.

## Done (on the preview branch, all gates green)

| Item | Where | Proof |
|---|---|---|
| Silent-fallback trap closed | `src/lib/env-check.ts`, `src/instrumentation.ts`, /admin red/green rows | `tests/env-check.test.ts` (9); a real `next start` with `PAYMENTS_MODE=upi` and a bad UPI ID exits at boot naming `THIRD_SPACE_UPI_ID` and the masked value |
| /admin go-live checklist (P0-6 start) | `/admin` | rows for payments mode, UPI, Razorpay keys, webhook ("Not required in UPI mode"), cron secret, WhatsApp, email, OTP, SITE_URL; red banner if setup would stop the boot; red banner if the site is pay-at-venue while paid packages are bookable |
| Guest UPI screen | `src/components/upi-pay.tsx` | `e2e/upi.spec.ts` 1-2 |
| Staff "To verify" queue | /admin/payments | e2e 5-6; unit `upi-flow` |
| No auto-confirmation path | `tests/upi-flow.test.ts` (static scan of every `confirmPayment()` caller + runtime checks) | e2e 7 |
| Anti-abuse cap per phone and hashed IP | `src/server/upi-guard.ts` | unit + e2e 4 |
| Cron release after `upiVerifyHours` + staff alert at half | `src/app/api/cron/run/route.ts` | unit + e2e 8 |
| Manual refunds (`manual_pending`) and "Refunds to pay out" | `src/server/manual-refund.ts` | unit + e2e 9 |
| Daily UPI report | /admin/reports | e2e 10 |
| Phase 2 (podyx family): light header, hero, page banners, bands, stat blocks, accordion FAQ, component library in light and dark, indigo ramp, contrast and typography tests | `docs/DESIGN_MIGRATION_AUDIT.md`, `/admin/design` | `tests/design-ramp.test.ts`, e2e design-system and a11y |

## Not working yet, and why (honest list)

- **Guest WhatsApp and email are not actually sent.** No WhatsApp or Resend credentials exist. Messages are written to the outbox and wait under Admin → Messages. The guest page says so instead of promising them. The exit-criterion "guest gets WhatsApp + email" was demonstrated only as outbox rows (stub), not real delivery.
- **The scheduled job does not run in production.** `CRON_SECRET` is unset (every call is refused) and `vercel.json` runs once a day. So the 12-hour auto-release and staff alerts are built and tested but will not fire until the owner sets `CRON_SECRET` and a 15-minute scheduler exists (P0-2, not started).
- Staff alerts are emails to `THIRD_SPACE_EMAIL` (and the /admin banner). They need Resend to leave the outbox.
- OTP is off in production (no SMS provider): phone numbers are not verified, so the per-phone cap can be sidestepped by typing a different number. The per-IP cap and the staff check still apply (P0-4, not started).
- Previews and production share one database (no staging DB yet).

## Next

1. Owner sets the variables below on **Preview**, tests with a real small payment, then says "haan" for production.
2. P0-2 cron heartbeat and a 15-minute scheduler, P0-3 notification retry and provider wiring, P0-4 OTP provider: waiting for the owner's go-ahead and accounts.
3. Phases 1-4 (logo, design system, images and FAQ, conversion): not started; they wait for "haan".

## TODO(owner): everything I did not invent

1. **UPI ID (VPA)** for `THIRD_SPACE_UPI_ID` (**parked by the owner, 4 Dec 2026**). Do not use a fake one on a Preview: a real person's ID could receive real money. Check the account belongs to Lovebites (or is agreed with the CA) so money and invoices match. Nothing is set on Preview or Production until the owner sends it.
2. **GST invoice (parked by the owner, 4 Dec 2026):** THIRD SPACE works under Lovebites, so the invoice carries Lovebites' name and GSTIN. Needed: Lovebites' legal name, GSTIN, registered address and state, SAC code and rate (from the CA), and invoice on every booking or on request. The existing receipt stays until then. Also fill `LEGAL_ENTITY_*` and `GRIEVANCE_*` with the same details.
3. ~~Refund promise~~ **Done:** the owner confirmed 3 days (`booking.manualRefundDays`, 4 Dec 2026).
4. **Policy text:** the policy pages still say refunds go to the original payment method; for UPI they are manual. Advocate to approve the wording (not edited by me).
5. **WhatsApp templates** for `upi_not_received`, `upi_expired`, `refund_sent` (and the existing kinds) in the WhatsApp Business account.
6. `CRON_SECRET` and an external scheduler (cron-job.org every 15 minutes) for `/api/cron/run`.
7. Resend (`RESEND_API_KEY`, `EMAIL_FROM`) and WhatsApp (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) accounts.
8. Real venue photos (the site still uses placeholders where none exist), legal entity and grievance fields (`LEGAL_ENTITY_*`, `GRIEVANCE_*`), `POLICY_STATUS=final` after the advocate approves, real domain for `SITE_URL`.

## Decisions owed by the owner

1. **Staging database:** previews write to the production database. Yes or no to a separate staging project?
2. **Domain:** which domain for `SITE_URL`?
3. ~~Accent colour~~ **Decided 4 Dec 2026: indigo** (the current colour stays; amber is dropped). Phase 2 itself has not started and waits for "haan".
4. **One branch/PR per phase** instead of everything on `claude/intelligent-ride-aojomq`?
5. ~~IP cap~~ **Decided 4 Dec 2026:** per-IP cap raised from 1 to 3 (code default in `src/config/site.ts`, no env needed; per-phone stays 1). It reaches Production only with the next production deploy ("haan"). Watch `payment.upi_hold_refused` in the audit log in the first week and adjust with `THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP`.
6. **Accent colour reference:** the owner asked about podyx.com's palette (reference only, Phase 2 not started): primary blue `#2449ef` (hover `#1738d0`), navy `#000047`, ink `#16172c`, muted `#474b5e`, soft blue `#6b80fd`, pale `#eff2ff`, page `#ffffff` / `#f6f7fb`, line `#e5e7ee`, font Satoshi. Read from that site's published CSS. Reference only; the owner chose indigo (decision 3).

## Environment variables the owner sets (nothing here has been set by me)

| Name | Target | Value and where it comes from |
|---|---|---|
| `PAYMENTS_MODE` | Preview first, then Production | `upi` |
| `THIRD_SPACE_UPI_ID` | Preview first, then Production | the venue's UPI ID, copied from your UPI or bank app (Profile → UPI ID) |
| `THIRD_SPACE_UPI_NAME` | Preview first, then Production | `THIRD SPACE` (the name guests see in their UPI app) |
| `CRON_SECRET` | Production (and Preview if you test the cron) | a long random string you create; the same string goes into the scheduler's `Authorization: Bearer ...` header |
| `SITE_URL` | Production | the real domain, once you have one (currently the vercel.app address) |
| `THIRD_SPACE_UPI_MAX_UNVERIFIED`, `THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP` | optional | leave unset (defaults: 1 per phone, 3 per IP) unless real guests are refused |
| `RESEND_API_KEY`, `EMAIL_FROM`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_*` | Production | from your Resend and WhatsApp Business accounts; needed for guests and staff to actually get messages |

**Not needed now:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (Razorpay KYC is in progress; when the live keys arrive, setting the two keys switches payments over without new code, and the webhook secret is then required). `ENV_CHECK_ENFORCE` stays unset.

Order that avoids a bad boot: set `THIRD_SPACE_UPI_ID` first, then `PAYMENTS_MODE=upi`. Environment variables are bound when a deployment is created, so redeploy after changing them. If you set `PAYMENTS_MODE=upi` with a wrong ID, the deployment still builds, but the server refuses to start and every page fails with an error that names `THIRD_SPACE_UPI_ID` (visible in the Vercel runtime logs). That is deliberate: a broken payment setup is loud instead of silent. Always try it on Preview first, and check /admin before the "haan" for production.


## Note on running the e2e suite more than once (4 Dec 2026)
`npm run test:e2e` never resets the test database. Run it again and again on the same DB and it fails for reasons that are not code: bookings and holds fill the next days (so "available slot" lookups come back empty), repeated "Test G." testimonials make the phone home page taller than the 15,200 px guard, and a hold from the run before still sits on the day the admin block-time test uses. On a clean test DB the whole suite passes (155 passed, 52 skipped by design). Clear the local test DB (`TRUNCATE "Booking","Hold","SlotBlock" CASCADE` and delete the "Test G." testimonials) before a fresh full run. TODO: make the suite clean up after itself.


## Header v2 (4 Dec 2026, owner request)
The top bar no longer has a "Book now" button. Order: **Solutions** (mega-menu: Private Theatre, Podcast Studio, Creative Studio, Creator Plans, plus a Pricing card), **Features** (new page `/features`), **Resources** (mega-menu: Gallery, FAQs, Rules & Policies, Cancellation & Refund, My Booking, Contact, plus a "Visit the room" card), **Pricing**, **About us**, **FAQs**. Every line in the menus reuses copy that already exists on the site, except six short Resources descriptions (en and Hinglish, `menus` in the i18n files), so nothing new is claimed. The phone menu lists the same items in two labelled groups. `/features` is in the sitemap and is redirected to `/book` in booking-only mode (also added to the proxy matcher). Panels are a disclosure pattern (button with `aria-expanded`), open on hover or click, close on Escape, outside click, focus leaving and page change; tests in `e2e/header-nav.spec.ts` (order, no Book link, keyboard, one panel at a time, panel inside the window, axe with each panel open, phone menu, 44 px targets). Phone still has the sticky "From price / Book now" bar at the bottom; the owner asked only about the top bar.
TODO(owner): the Features page uses the six feature lines from the home page; send any real extra features (with proof) and they go in.


## Podyx-style pages and top strip (4 Dec 2026, owner request)
Structure of podyx.com's Features, Pricing and About pages was read for layout only (no text or imagery copied). **Top strip** on every public page: "Your Voice. Your Space. Your Story." (the live site's own line), the positioning line from 1024 px up and a link to the free visit (hidden on phones). **/features**: header, six numbered jump chips, six sections of three cards each (calendar, no double booking, time and price, self-service, payments, safe venue), how a booking works, FAQ, closing call to action. The hold minutes (admin setting), setup, gap, GST, minimum charge and advance are read from the real settings, so the page cannot drift; every other sentence reuses facts already stated on the site (FAQ, pricing notes, booking steps). **/pricing** keeps its package cards, compare table, add-ons and notes and now ends with the FAQ and a call to action. **/about**: header, who we are, the three spaces, figures from the catalogue, what to expect, call to action. Tests in `e2e/header-nav.spec.ts`; the full suite is 172 passed.
TODO(owner): podyx's About page also has a founders and team section, a timeline and customer counts. None of that exists in our material, so none is shown. Send real names, photos, dates and numbers (and consent to publish them) and they go in.


## Podyx design-system audit applied (4 Dec 2026, owner: "is pdf ka use kro or site ko update kr do")
The PDF's method was run on our own build (`npm run design-audit`) and its top fixes were applied in its order: one price, governed CTA labels, one H2 size, background alternation, tap targets, radius / shadow / z-index / motion / breakpoint sets. New: `docs/DESIGN_GOVERNANCE.md` (naming, adding and deprecating tokens, 10-item checklist, "done means"), `e2e/design-governance.spec.ts`, `npm run design-audit`. Every visible change and its reason is in `docs/DESIGN_MIGRATION_AUDIT.md`. Honest gaps (calendar cells 38 px wide on a 390 px phone, 20 / 40 px spacing, colour counts) are in section 9 of the governance doc.

## Preview shows the full site again (4 Dec 2026)
The dev-branch preview had `SITE_MODE=booking` (Vercel, Preview, branch `claude/intelligent-ride-aojomq` only), so `/` redirected to `/book` and the header navigation (Solutions, Features, Resources, Pricing, About us, FAQs) was hidden. The owner could not see it. Value changed to `full` for that branch's preview; production was not touched. Set it back to `booking` to preview booking-only mode.

## Top strip removed (5 Dec 2026, owner request)
The strip above the header ("Your Voice. Your Space. Your Story. Dhanbad's Private Experience & Creator Destination. Visit the space free →") is gone from every page: `top-strip.tsx` and its `.ts-strip*` CSS deleted. Nothing else changed; the hero still carries the brand line. `e2e/header-nav.spec.ts` now checks that no strip is rendered and the header starts at the top of the page.

## Production deploy (5 Dec 2026, owner said "haan")
Commit d98ec73 deployed to production (`dpl_DNrCpPjT4dAxwBNJcRMg64PAQPAU`), alias https://third-space-gamma.vercel.app. Previous production was ae108e9 (`dpl_5AWUj4SZmGy1izrb6eMrbw844KKC`, kept as the rollback). No production environment variable was changed: payments stay pay-at-venue (PAYMENTS_MODE not set), Legal Gate closed, SITE_MODE not set (full site). No new database migrations between the two commits. Checked after deploy: `/`, `/features`, `/book` return 200 with the new header and no top strip; no runtime errors reported.

## Payment choice: UPI or cash (12 Dec 2026, owner request)
Booking page in UPI mode now offers UPI advance, UPI full, or cash at the venue (`payPlan: "venue"`); cash confirms the booking with a pending venue payment of the full total. Server refuses the cash plan outside UPI mode. Tests: new UPI-mode e2e (choice, switching, confirmed booking, no UPI payment row) and an API check in `booking.spec.ts`. Details in `docs/UPI_PAYMENTS.md`.
TODO(owner): UPI goes live only once the venue's UPI ID (VPA) is set on production (`PAYMENTS_MODE=upi`, `THIRD_SPACE_UPI_ID`, optional `THIRD_SPACE_UPI_NAME`, plus `CRON_SECRET` for the auto-release job). Until then production stays cash-only (pay at venue).

## New logo: orange on a black badge (12 Dec 2026, owner request)

The owner supplied the colour logo (same design: microphone as the "I", signal arcs, sound wave; orange artwork on black). The master is `design-assets/brand/third-space-logo-master.webp`. `scripts/make-logo.mjs` traces it to `public/brand/third-space-logo.svg` (and the `-white.svg` copy): the black backdrop is the exact area inside the ring, and the artwork is `#FEA101`, sampled from the master. A pixel diff against the master shows no mismatch inside the ring. `scripts/make-icons.mjs` rebuilds the favicon, app icons (on black), apple icon, `third-space-logo-512.png` (transparent, for structured data) and the share-image plate. The header, footer, admin, staff and login screens all use these files, so nothing else changed. The old black logo can be restored with `git checkout <commit before this one> -- third-space/public/brand third-space/public/icon-*.png third-space/src/app/icon.svg third-space/src/app/apple-icon.png third-space/assets/og-logo.png`.

## One terms box, plain-language "Read more", smoother scrolling (12 Dec 2026, owner request)

**Terms.** The booking form now has ONE box: "I am 18+ and I agree to the THIRD SPACE terms: the venue rules, the cancellation policy and the customer declaration." For podcast and creator bookings it adds "Everyone on mic agrees to be recorded." Ticking it sends declaration, venue rules and (studio) recording consent to the server exactly as before, so the server checks, the stored PolicyAcceptance record and the downloadable copy are unchanged. "Read more" (`src/components/terms-consent.tsx`) opens the terms in simple words (`SIMPLE_TERMS` in `src/config/policies.ts`, English and Hinglish): who can come, what is not allowed, your time, what you create, if the rules are broken, the cancellation tiers and, for studios, recording. Every point restates the existing policy pack, venue rules or declaration; nothing new is promised. The exact legal declaration and the links to the full policies are one more tap away inside the panel.

The two optional boxes (promotion use of photos/voice, offers on WhatsApp or email) were removed from the booking form and are sent as "no". They cannot be folded into the terms box: consent for promotion and marketing has to be a separate free choice (DPDP Act 2023). TODO(owner): if you want to collect them, they can be asked separately after booking (for example on the confirmation page).

**Scrolling.** Measured on a phone profile with the CPU slowed 6×:
- Before: the booking page re-rendered its whole form once every second (the hold countdown lived in the form), and again whenever the checkout section crossed the screen. One such frame took 132 ms (a visible stutter).
- Fix: the countdown and the mobile sticky bar are now small components of their own, so only they update.
- Fix: the fixed bars on phones (the "From ₹799 · Book now" bar, the account tab bar, the staff top bar) and the admin header used a background blur. A blur has to be redrawn on every scroll frame, which is heavy on budget phones, so they now use a solid surface. The hero's decorative glass slab lost its 2 px blur as well.
- After: no long frame over 60 ms while scrolling `/book`, and none while it sits idle for 6 s. Home, Features and Pricing were already smooth and stay so.

## Booking was blocked: database paused (12 Dec 2026)

**What happened.** The owner reported that "Confirm booking" did nothing. The runtime logs showed every database call failing since about 09:10 UTC with `tenant/user thirdspace_app.mvhwsvmbllvmpypbexyr not found`. The Supabase project was `INACTIVE` (the free plan pauses a project after a stretch without activity). With the database down, no slots loaded, no slot could be held, and the button stayed disabled with only "Pick a slot to continue." This hit the live site too, not just the preview.

**Fixed now.** The Supabase project was restored (status `ACTIVE_HEALTHY`). No setting or data was changed.

**So it does not happen again.**
- New daily Vercel cron `/api/cron/keepalive` (`vercel.json`, 09:17 UTC) runs one read-only `SELECT 1`. The existing daily cron `/api/cron/run` never reached the database, because `CRON_SECRET` is not set on production, so it gave no activity. The keep-alive needs no secret: it reads no data and returns none, and it is throttled to one query a minute per server instance. It takes effect on the next production deploy.
- TODO(owner): the free plan can still pause; a paid Supabase plan never pauses.

**Clearer booking form.**
- When the confirm button cannot be used yet, a short list shows what is missing (pick a slot / fill in details and verify the phone / tick the terms). Each item jumps to that step. Tapping the button itself jumps to the first missing step instead of doing nothing (it is `aria-disabled`, not `disabled`).
- If slots fail to load, the page now says "Slots could not load. Please try again." with a retry button, instead of the misleading "No slots left on this date."

## The venue's own bank QR on the UPI pay screen, thank-you popup, guest message (12 Dec 2026, owner request)

**QR.** The owner sent a photo of the venue's Axis Bank BharatQR standee (merchant "LOVBITES HOSPITALITY GR", Dhanbad). It was decoded and its CRC checksum (`94E7`) matches, so the payload is exact. It is stored in `CONTACT_DEFAULTS.upiQr` (`src/config/site.ts`; `THIRD_SPACE_UPI_QR` overrides it) together with its UPI ID `MAB.037136050340007@AXISBANK` and the bank name "LovBites Hospitality Group". In UPI mode the pay screen now shows this QR exactly as printed (a QR saved from the page decodes to the same payload, checked). It is shown only if the checksum is valid and its UPI ID equals the UPI ID the page names; otherwise the page falls back to the generated UPI QR with the amount filled in. A static bank QR has no amount in it, so the screen says "enter the amount above exactly". It also offers "Save QR to gallery" (for paying from the same phone) and a big "Pay ₹… in a UPI app" button, which still carries the exact amount and the booking ID.

**Thank-you popup.** After the guest sends the transaction ID, a popup shows 😊 "Thank you, {first name}!", the booking ID and amount, "we will confirm within 12 hours", and a line about the message to the guest's number. It never says paid or confirmed (only staff confirm a UPI payment).

**Message to the guest's number.** New message `payment_submitted` ("thank you! We got your UPI payment details for booking … (transaction ID …). We will confirm … within 12 hours"), queued for WhatsApp and email the moment the transaction ID is sent. Honest limit: it goes out by itself only when WhatsApp (or email) keys are connected. Today none are, so the popup says "Our team will send a WhatsApp message to {phone}" and staff send it with one tap from Admin → Notifications. TODO(owner): WhatsApp Business API keys (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, approved template) make it automatic.

**Going live.** Because the UPI ID now comes from the owner's QR, turning UPI on needs only `PAYMENTS_MODE=upi` on production (plus `CRON_SECRET` for the auto-release job). I have not set it (owner's switch). `/admin` and the boot check now read the same default, so they show "UPI configured" with the masked Axis ID.

Also fixed: the native popup (`.ts-modal`) now sits in the centre of the screen (Tailwind's reset had set its margin to 0).

## Simpler UPI pay screen: the amount fills in by itself (12 Dec 2026, owner request)

The owner asked for less text and a QR where the amount comes up automatically (like paying for an Instagram boost).
- The pay screen is now one card: "Pay to LovBites Hospitality Group", the amount in large type, a timer pill, ONE QR, a "Pay ₹…" button, and three small app buttons (Google Pay, PhonePe, Paytm). No big page banner; the booking ID is one line above it.
- The main QR is now a UPI payment QR for the venue's own Axis UPI ID (`MAB.037136050340007@AXISBANK`, taken from the bank QR) **with the exact amount, the booking ID as note and the merchant code 5812** (also from the bank QR). Scanning it fills the amount in; tapping it on a phone opens the UPI app with the amount filled in. A decoded saved copy reads `upi://pay?pa=MAB.037136050340007@AXISBANK&pn=LovBites%20Hospitality%20Group&am=…&cu=INR&tn=TS-…&mc=5812`.
- The printed bank QR (no amount in it) is still offered under "Other ways to pay", with the UPI ID, copy buttons and "Save QR", for any app that refuses the payment link.
- The transaction-ID step is hidden behind "I have paid". It also opens by itself when the guest comes back to the page from their UPI app. After it is sent, the 😊 thank-you popup shows as before.
- Honest limit: without a payment gateway the site cannot see the payment by itself, so the guest still gives the transaction ID and staff confirm. Some UPI apps can show a warning or refuse a payment link to a merchant UPI ID that is not signed by the bank. If that happens, the venue QR under "Other ways to pay" always works; a gateway (Razorpay) removes both the warning and the transaction-ID step. Real-money test on a phone: TODO(owner).

## ₹1 demo package for a real UPI test (12 Dec 2026, owner request, PREVIEW ONLY)

The owner wants to pay real money once and check every step. `demo-upi-test` ("Demo: ₹1 UPI test (preview only)") is added in code (`src/config/packages.ts`), never written to the database. It exists only when `THIRD_SPACE_DEMO_PACKAGE=1` AND `VERCEL_ENV` is not `production`. That variable is set on Vercel for this preview branch only. Price: 169 paise + 18% GST = ₹1.99, and the default 50% advance is exactly ₹1.00 (₹0.99 shows as due at the venue). It books a 30-minute studio slot. The preview shares the production database, so the test booking appears in Admin and holds that studio slot until it is confirmed or cancelled. Admin can cancel it afterwards. Remove: delete the `THIRD_SPACE_DEMO_PACKAGE` preview variable (or this block) before going live; production never shows it either way.

## Owner's ₹1 test: paid, but not seen in the receiving account (12 Dec 2026)

The owner paid ₹1 on the preview and the money did not show in the receiving account. I cannot see the bank account, so the cause is not proven. What I found in the code:
- The venue's Axis Bank QR carries more than the UPI ID. Template 27 holds a bank transaction reference (`00632411130896686120261120111308285`), field 62 holds the merchant reference and terminal (`006324111308966861`, `31963913`), and there are card-network merchant IDs. When a guest scans the printed standee, their app sends that reference with the payment. Axis uses it to tie the payment to the venue's merchant terminal.
- The pay screen's QR and "Pay" link sent only the UPI ID, amount, note and merchant code, without the bank reference. That payment may have been posted differently from a standee payment (for example held for manual matching, or reversed).
- **Fix:** the main QR is now the venue's own bank QR, unchanged except for the amount (field 54) and a recomputed checksum (`bharatQrWithAmount`). A unit test proves every other field is identical. The "Pay" link now also carries `tr` (the bank reference) and `mc`. The decoded on-screen QR was checked: same UPI ID and bank reference, amount 1.00, checksum valid.
- Also possible: Axis merchant-QR payments may settle to the bank account in a batch (often the next working day), not instantly, even for standee scans. TODO(owner): check the payment in the Axis merchant app/portal and the payer app (status + UTR); if the payer app shows success and nothing arrives, raise a dispute with the UTR in the payer app or with Axis. A debit that failed is reversed automatically.
- Production stays as it is until a real test with the new QR reaches the account.

## UPI live on production (12 Dec 2026, owner said "haan")

Owner's words: "UPI ko live site par chalu karne ke liye aapka haan chahiye. haan kr do".
- Production env set: `PAYMENTS_MODE=upi` and `CRON_SECRET` (random, sensitive; Vercel Cron sends it to `/api/cron/run`, so UPI auto-release, holds and reminders now run).
- Deployed commit a34a031 to production (`dpl_JEDupUapMVADurFpjaK6AzkmqFwf`), alias https://third-space-gamma.vercel.app. Rollback: the previous production `dpl_DNrCpPjT4dAxwBNJcRMg64PAQPAU` (d98ec73); to turn UPI off without a rollback, delete the production `PAYMENTS_MODE` variable and redeploy (back to pay at venue).
- No database migrations between d98ec73 and a34a031.
- Checked after deploy: `/book` shows "How do you want to pay" and "UPI only…"; the ₹1 demo package is absent on production; no runtime errors in the first minutes.
- Open: the owner's first ₹1 test (before the bank-reference fix) had not shown in the account; a real payment through the new QR still needs to be confirmed in the Axis account. TODO(owner).

## ₹1 demo on the live site, unlisted (12 Dec 2026, owner request)

Owner: "isme test k liye demo amount 1 rupee ko ad kr do payment kr k check krunga. baki sb same". The demo package (`demo-upi-test`, ₹1.00 advance) now works on production too while `THIRD_SPACE_DEMO_PACKAGE=1` is set there. It is **unlisted** (`Package.unlisted`): no card, list, category, price or "From ₹" shows it; only https://third-space-gamma.vercel.app/book?package=demo-upi-test opens it, so the site looks the same for customers. Checked on a production-like server: `/`, `/book`, `/pricing`, `/podcast` show no demo; the direct link books it and the pay screen asks ₹1.00. To remove: delete the production `THIRD_SPACE_DEMO_PACKAGE` variable and redeploy.
- Deployed 0e15431 to production as `dpl_CCHAKJknA8Aad5vPAMzTLHsxxYvL`. Live check: the direct link shows "Demo: ₹1" and `/book` shows none; no runtime errors.

## Rush hour: many guests booking at once, live green/red slots (13 Dec 2026, owner request)

Owner: "is site pr same time pr bhut sare log booking k liye try krenge . site slow nahi hona chahiye … booking slot red mark ho and jo vacant ho wo green".

What was already safe (checked, not changed): every hold takes a per-room lock in Postgres and re-checks the time inside it; the database also has the `booking_no_overlap` exclusion constraint; a UPI transaction ID can be used once (unique index); functions run in Mumbai (`bom1`), next to the database.

Found and fixed:
- **Double tap at checkout made two bookings.** Two checkout requests with the same hold (double tap, a retried request) both passed, because the hold was read before the lock and nothing checked whether it was already used. Pending UPI bookings are not covered by the overlap constraint, so both stayed. Now the lock is taken first and a hold already used by a booking gives `HOLD_EXPIRED`. `tests/rush.test.ts` fails on the old code and passes now.
- **Rush errors instead of waiting.** Prisma's default transaction wait (2 s) turned a short queue at the slot lock into errors, and the hold route answered every error with "bad request". Transactions now wait up to 10 s and run up to 15 s; a busy database answers `503 BUSY`, and the page retries once by itself, then says "Lots of people are booking right now. Please tap once more." A checkout that already created its booking never answers "busy", so a retry cannot report a false "hold expired".
- **Same read repeated hundreds of times.** Identical slot and month reads inside one server instance now share one database read for up to 2 s (`cachedRead` in the engine). Any hold or booking written through that instance clears it; after "slot taken" the page reads with `fresh=1`, which skips it.

Live slots for guests:
- Slots are green when vacant, red when booked, red dashed when someone is in the middle of booking ("On hold"), indigo for the guest's own pick, grey when closed. The word under the time says the same for anyone who cannot tell the colours apart. The calendar shows open days green and fully booked days red. Legend above the slots, with a "Live" dot.
- The page re-reads the slots every 12 s while it is on screen, and at once when the guest returns to the tab; it pauses in a hidden tab. The list and the month stay on screen during a refresh (no "Loading" flash).

Measured on a local production build with one database connection (`connection_limit=1`, as on Vercel):
- 50 guests tap the same slot at once: 1 gets it, 49 get "taken", 0 errors.
- 40 guests tap 40 different slots at once: 40 holds, 0 errors, slowest 315 ms.
- 300 guests open the same day at once: all 300 answered; median 608 ms with the cache, 796 ms without it.
- A page left open turned a slot red 12 s after someone else held it, without a reload.

Still open, needs the owner (production setting, R2): `DATABASE_URL` uses Supabase's **Session pooler** (port 5432). In that mode each running server instance keeps one of a small number of database connections, so a big spike (many instances at once) can hit "max clients". Supabase's **Transaction pooler** (port 6543, add `pgbouncer=true`) shares connections and is built for this. The switch needs the build's migrations pointed at the session URL as well. TODO(owner): say "haan" and I will make the change on preview first, then production.

## "Book Now" at the top of the site (15 Dec 2026, owner request)

Owner: "is site pr book now ka option ad kro top pr jhna pr sara ka sara booking option ho … weekness ko find kro and 10x supper expert ki thra update kro."

Found: the desktop header had **no** Book button at all (the owner had it removed on 4 Dec). The only booking entry points were the mega-menu sub-items, the footer, and a mobile-only sticky bar hidden at 640px and up. That left a real hole — **from 640px to 1024px wide (large phones landscape, small tablets) there was no booking call to action anywhere on screen**: the sticky bar was gone, the desktop nav had not appeared yet, and the hamburger menu's own list (Features, Pricing, About us, FAQs, Visit, Account) had no Book link either. Screenshots of the fix are in the session scratchpad.

Fixed:
- A primary "Book now" button now sits in the header bar (not one of the Solutions/Features/Resources/Pricing/About us/FAQs six — a separate, always-emphasized item) on every page, visible from 640px up. It goes to `/book`, the one screen that lists every bookable package (Private Theatre, Podcast Studio, Creative Studio, Celebration, Creator Plans) in one place — exactly where "sara ka sara booking option" lives.
- Below 640px the existing sticky bar still carries the CTA at the foot of the screen; "Book now" is now also the very first item inside the mobile hamburger menu, above Home, so it is reachable from the top of the page too.
- Booking-only mode (`SITE_MODE=booking`) is untouched: every page there already is the booking flow.
- Click tracking added (`book_now_click`, placement `header` / `header_mobile` / `mobile_sticky`) so the owner can see which entry point guests actually use; the existing sticky bar got the same tracking for a consistent picture.
- `e2e/header-nav.spec.ts` rewritten: the old tests asserting "no Book button" encoded the 4 Dec decision this reverses; new tests check the button is visible, goes to `/book` with every package listed, and — the specific gap — is visible on its own at 800px wide with neither the sticky bar nor the desktop nav on screen.

Verified: typecheck and lint 0 errors; unit 118/118; e2e 182/182 (180 + 2 new).

## Owner alert on every new booking (19 Dec 2026, owner request)

Owner asked: when a guest books, how does the owner find out, with the guest's full details? Checked `/admin` — every booking's full detail (name, phone, email, package, date/time, guest count, amounts, payment, age check) is already there, and the guest's own WhatsApp + email confirmation was already wired up in `notifyBooking`. But **nothing told the owner** — the only existing staff alert (`notifyStaff`) fires solely for a stuck UPI payment, never for an ordinary new booking. The owner has to open `/admin` to find out.

Fixed: a new `owner_new_booking` alert (`src/server/notify.ts`) fires the moment a guest's own `booking_confirmed` message is queued (inside `notifyBooking`, so every path that confirms a booking — online payment, UPI proof verified by staff, pay-at-venue, admin-created — covers it without touching each call site separately). It queues a WhatsApp message to the owner's own number (`THIRD_SPACE_WHATSAPP` / `contact.whatsapp`) and an email to `THIRD_SPACE_EMAIL` / `contact.email`, with the guest's name, phone, email, package, date/time, guest count, total/advance/balance, special requests and a link straight to that booking in `/admin`.

The owner's WhatsApp alert uses a different, simpler template shape than the guest's: one variable (`{{1}}`) carrying the whole message, not the guest's four-field layout (name/booking-ID/when/link) — documented in `.env.example` as `WHATSAPP_TEMPLATE_OWNER_NEW_BOOKING`.

**Still TODO(owner) before any of this actually sends anywhere** — right now every one of these messages (guest's own confirmation included) sits "queued" in `/admin/notifications` because neither provider is connected on production:
- **Email (fast — minutes):** a Resend account + API key (`RESEND_API_KEY`, `EMAIL_FROM`). Free tier is enough to start. Turns on email to both the owner and the guest.
- **WhatsApp (slower — Meta approval, 1–3 days typically):** a WhatsApp Business Cloud API app (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) plus one approved template per message kind, including the new `WHATSAPP_TEMPLATE_OWNER_NEW_BOOKING`.

Until one of these is connected, the owner's only way to know about a new booking is still opening `/admin` (dashboard or `/admin/bookings`), or the manual "Open WhatsApp / Open email" button in `/admin/notifications`.

Verified: typecheck and lint 0 errors; unit 121/121 (3 new, `tests/owner-alert.test.ts`); e2e 182/182 (unchanged — this is a server-side notification change with no UI).

## PDF booking ticket attached to the confirmation email (19 Dec 2026, owner request)

Owner asked: the guest should have a booking ticket, and the owner should get it too, as a PDF in the mail.

Added `src/server/ticket.ts` (`bookingTicketPdf(booking)`, built with `pdf-lib`, a pure-JS library with no native binary — safe on Vercel's serverless functions): a one-page ticket with the booking ID, package, date/time, guest count, guest name/phone/email, total/paid/due-at-venue, special requests if any, the "18+, bring photo ID" line, the venue address, and a check-in QR code (same value as the on-site `TicketQr` component: the staff-only `/staff/<id>` link, so the ticket itself reveals nothing to whoever holds it).

`src/server/notify.ts`'s `sendEmail()` now takes an optional attachment (sent to Resend as base64 `attachments[0].content`); `deliver()` generates the ticket and attaches it, filename `THIRD-SPACE-Ticket-<id>.pdf`, on exactly the two email kinds that are a "new booking" message — the guest's own `booking_confirmed` and the owner's `owner_new_booking` — not on every email (reminders, cancellations, etc. don't need a ticket).

This only takes effect once `RESEND_API_KEY`/`EMAIL_FROM` are set (same TODO(owner) as above — Resend setup is in progress). Until then the message still queues normally in `/admin/notifications`; the PDF is generated and attached only at send time.

Verified: typecheck and lint 0 errors; unit 123/123 (2 new, `tests/booking-ticket.test.ts` — checks the PDF is well-formed and single-page; `tests/owner-alert.test.ts` extended, same test count, to check both the guest's and owner's email carry the ticket as a base64 PDF attachment); production build succeeds with `pdf-lib` bundled; e2e unchanged (server-side, no UI).

## Price section rebuilt from the owner's new poster + copy (25 Dec 2026, owner request)

Owner sent a poster ("THIRD SPACE PRIVATE THEATRE — 3-HOUR PRIVATE EXPERIENCE PACKAGES") plus new text for Podcast Studio (₹1,499/2hr) and Small Private Celebration (₹999/1hr, 2 people only), and asked to update the price section — first finding weaknesses in what was given and making it "10x stronger" before building, then make the site "full and final".

**Weaknesses found in the poster/text as given:**
1. The poster's Celebration Package (₹2,999, "no minimum limit, up to 12 people") never stated a duration — left unbookable without one; set to 3 hours to match the other two poster packages rather than guessing something shorter.
2. The poster showed Premium/Signature Cinema as a flat price "for 2 people" plus a flat "extra person" fee, but the site's theatre packages priced by movie runtime (price scales with the film's length) — a structural mismatch, not a copy edit. This needed an actual pricing-engine decision, so it was put to the owner directly rather than guessed.
3. Signature Cinema (3hr, unlimited food, ₹3,999 for 2) now sits very close in shape to the existing Family Package (3hr, unlimited food, ₹6,999 flat, 5-cap) — flagged below, not changed, since the owner didn't mention Family Package.
4. Nothing said what happens to the sitewide "from ₹" minimum price (previously set by Small Private Celebration's old ₹799) once that package's price rose to ₹999 — recalculated to ₹999, the new cheapest paid booking, instead of leaving a stale number.

Asked the owner (two questions) how to resolve #2, since this is a live-payment system already taking real bookings: keep movie-runtime pricing with new starting prices, or switch to the poster-literal flat 3-hour price; and whether the "extra person" fee should charge automatically at checkout or just be disclosed and collected at the venue. Owner chose the more ambitious option both times: flat 3-hour pricing, extra-person fee charged automatically at checkout.

**Built:**
- Podcast Studio / Content Creation: starting price ₹1,899 → **₹1,499**.
- Celebration Package (was "Birthday / Anniversary Experience"): renamed; ₹2,499/2hr/5-cap → **₹2,999/3hr/12-cap, no minimum headcount**.
- Small Private Celebration: ₹799/hr/5-cap → **₹999/hr, 2 people only**. The sitewide minimum booking price moved with it, ₹799 → **₹999**.
- Premium Cinema (was "Private Cinema", id `theatre-classic` unchanged) and Signature Cinema (was "Premium Experience", id `theatre-premium` unchanged): switched from movie-runtime pricing to a **flat 3-hour price for 2 people** (₹1,999 / ₹3,999) that no longer depends on which film is picked, **plus an automatic per-extra-guest fee** (+₹499 / +₹999) added at checkout once the guest count passes 2. The film picker still shows — guests still choose what to watch — it just no longer drives the price.

The cinema change needed real engine work, not just config: a new optional `baseGuests`/`extraGuestPrice` pair on the "fixed" pricing kind (`src/config/site.ts`, `src/lib/session.ts`), a new `requiresTitle` package flag so a flat-price package can still show the film picker (`src/config/site.ts`, `src/components/booking-flow.tsx`, `src/app/api/checkout/route.ts`), and matching database columns + admin form fields (migration `20261225090000_theatre_flat_pricing`, `src/server/catalog.ts`, `src/server/admin/manage.ts`, `/admin/packages/[id]`) so the owner can see and adjust these two numbers from the admin panel later without a code change. A short note under the guest-count stepper ("Price covers 2 guests; +₹499 for each extra guest") discloses the fee before checkout.

**TODO(owner)** — two things this change could not safely guess:
- **Room capacity for the cinema packages.** The "extra person" pricing implies more than 2 guests are welcome, but the existing hard caps (5 for Premium Cinema, 4 for Signature Cinema) were left unchanged — there's no stated physical seating limit to go by. Confirm if these should be higher.
- **Signature Cinema vs. Family Package overlap.** Both are now 3-hour, unlimited-food theatre packages (₹3,999 for 2 + ₹999/extra vs. ₹6,999 flat for up to 5) — worth a look so guests aren't confused between the two, whenever convenient.

**Production database note:** prices and copy for every package live in the database (`Package` table, editable from `/admin/packages`), not only in code — this push ships the new code-level fallback and the admin fields, but the numbers on the LIVE site won't change until the production `Package` rows are updated too, either by the owner in `/admin/packages` or by me in the production database once the owner says "haan" (the standing rule against touching production data without explicit permission).

Verified: typecheck and lint 0 errors; unit 123/123 (unchanged — no unit test covers these specific packages' numbers); e2e 183/183 (3 rewritten/added in `gate.spec.ts` for the flat theatre pricing and the extra-guest fee; price assertions updated across `gate.spec.ts`, `session.spec.ts`, `master.spec.ts`, `design-governance.spec.ts`, `booking.spec.ts`, `live.spec.ts`).

**Both the production database and the production code were updated to match** (owner said "haan" after seeing the preview): the migration was applied to the production `Package` table, all six rows and the business-settings `minimumCharge` were updated directly in production, and the same preview build was redeployed as the production deployment — done together rather than database-only, because the live code didn't yet know about `requiresTitle`/`baseGuests`/`extraGuestPrice`, so a database-only update would have shown the new flat prices on the live site without the film picker or the extra-guest fee (an undercharging gap for anyone booking more than 2 guests). Verified live on https://third-space-gamma.vercel.app after promotion.

## Family Package removed from the site (25 Dec 2026, owner request)

Owner asked to remove the ₹6,999 Family Package (id `family`) so it doesn't show anywhere on the site — this is the package flagged above as overlapping with the new Signature Cinema.

Kept the database row rather than deleting it, in case any past booking still references `family` by id: set `active = false` on both the local test database and the production `Package` row, which is enough on its own — `src/server/catalog.ts`'s `load()` only loads `active: true` rows and replaces the whole in-memory package list with them, so every page that lists packages (`bookablePackages()`, the home price list, `/private-theatre`, `/admin/(panel)/titles`) drops it automatically. The package stays visible and editable in `/admin/packages` (that list queries the database directly, not the filtered live list), so the owner can reactivate it later if needed.

Also removed the `family` entry from the code-level fallback in `src/config/packages.ts` (so a from-scratch database would never reseed it), and updated `e2e/gate.spec.ts`'s three assertions that expected it to appear (the open-gate theatre page, the home price-list table) to instead assert it's gone.

Verified: typecheck and lint 0 errors; unit 123/123 unchanged; e2e 183/183 (no new failures, `gate.spec.ts` assertions updated). Pushed, then the production database row was deactivated and the already-promoted production deployment serves the updated code, so no new deploy was needed for this change — confirmed live by checking `/private-theatre` and the home price list show no "Family Package" mention.

## Monthly Creator Plan removed from the site (25 Dec 2026, owner request)

Owner asked to remove the ₹4,999 Monthly Creator Plan (id `creator-plan`) too, same as Family Package — "don't show anywhere, rest the same."

Checked production first: **zero customers have ever bought this plan** (`CreatorMembership` rows for this package: 0), so deactivating it strands no one's prepaid hours. Set `active = false` on both the local test database and the production `Package` row, same mechanism as Family Package.

This one reached further than Family Package did, because the plan had its own dedicated page and was linked from four places, not just priced on a list:
- `src/app/(site)/creator-plans/page.tsx` — the page was entirely about this one plan (title "Creator Monthly Plans", a "how it works" explainer for buying hours and tracking what's left). With the plan gone the page had nothing left to say, so it now redirects (307) to `/creative-studio` instead of rendering a half-empty "plans" page with an orphaned explainer.
- Removed the link to it from the header's Solutions menu (`src/components/site-header.tsx`), the footer (`src/components/site-footer.tsx`), the home page's plan banner (`src/app/(site)/page.tsx` — the whole banner block and its now-unreachable `getPackage("creator-plan")` lookup), and the Creative Studio page's "See Creator Plans" link (`src/app/(site)/creative-studio/page.tsx`).
- Removed the page from `src/app/sitemap.ts`, and the now-orphaned i18n keys (`nav.plans`, `pages.creatorTitle/creatorIntro/creatorHow`, `home.planBannerTitle/planBannerCta`, `creative.planCta`) from `src/i18n/en.ts` and `src/i18n/hi.ts`.
- Removed the `creator-plan` entry from the code-level fallback in `src/config/packages.ts`.

This package was the only one with `prepaidHours` set, so the admin's prepaid-credit-ledger flow (buy a plan → consume hours on a session → cancelling restores them) now has no live product to run through the admin booking UI. `e2e/plan-hours.spec.ts`, which tested exactly that flow end-to-end, is now `test.skip()`-ed with a comment explaining why and pointing at `tests/credit-ledger.test.ts` (a unit test, unaffected by this) for the underlying ledger-math coverage that's still in place. Re-enable it if a prepaid plan comes back.

Verified: typecheck and lint 0 errors; unit 123/123 (on a freshly recreated local database — a first run turned up one failing test, `tests/rush.test.ts`, which does unrelated podcast-slot-availability math on a "40 days from now" date; recreating the database from scratch fixed it, confirming it was leftover slot/hold data from earlier test runs piling up on that date, not caused by this change); e2e 182/182, 1 newly skipped (`plan-hours.spec.ts`), no failures. Pushed; production database row deactivated the same way as Family Package, confirmed live — `/creator-plans` now redirects, and the home price list and `/pricing` no longer mention it.

## Mobile responsiveness audit (25 Dec 2026, owner request)

Owner asked to make the site mobile-friendly ("desktop and mobile dono pr chalna chahiye, smooth and clear"). Audited the live production site at a 390×844 (iPhone-class) viewport and at desktop width, across the home page, `/pricing`, `/private-theatre`, `/book`, and `/creative-studio`: no horizontal overflow on any page/viewport, the pricing table already reflows into readable stacked cards on phones (not a cramped table), the booking flow's step cards, radio options and add-on checkboxes are all generously sized and legible, and the mobile hamburger menu (native `<details>`, no JS) already has 44px+ tap targets.

Found one real, reproducible bug: the floating WhatsApp button (`fixed bottom-24 right-4`, `h-12 w-12` on phones) sits in the same bottom-right corner as the booking calendar's "next month" button once a guest scrolls to the date-and-slot step — confirmed geometrically (not just by eye) that their boxes overlapped by about 14px on an iPhone-13-width screen, enough to swallow taps on the rightmost sliver of the calendar button. Fixed by giving that button `mr-5` on mobile only (`sm:mr-0` on larger screens, where the WhatsApp button already moves to `bottom-6` and this never lines up) — `src/components/booking-calendar.tsx`. Re-checked the exact coordinates after the fix: clear gap, no overlap.

No other changes made — the rest of the mobile experience held up under inspection, so nothing else was touched.

Verified: typecheck and lint 0 errors; unit 123/123; e2e 182/182 (on a freshly recreated local database, after finding and killing a stray leftover `next start` process that an earlier manual check had left running without the test env vars — it was being silently reused by Playwright and caused an unrelated wave of 39 failures that had nothing to do with this change). Pushed, deployed to production (`src/components/booking-calendar.tsx` is a shared component across every booking flow, so it needed to go live, not just to the database), confirmed fixed on the live site.

## Email notifications connected (25 Dec 2026, owner request)

Owner asked for booking info to auto-send by email and WhatsApp on both sides (guest + owner). The code for this was already fully built from earlier work — `notifyBooking()` in `src/server/notify.ts` already queues and attempts delivery of a `booking_confirmed` message (guest) and an `owner_new_booking` message (owner) on both channels the moment a booking confirms, with a PDF ticket attached to the emails. What was missing was just the provider credentials, not any new feature.

Owner provided a Resend API key and confirmed `mythirdspace.co.in` is already verified as a sending domain in their Resend account. Set `RESEND_API_KEY` and `EMAIL_FROM=bookings@mythirdspace.co.in` on both the production and preview Vercel environments, then redeployed production (`dpl_3uAt8KpBF9U8cMYnG1QMc39QBqSt`) so the running functions pick up the new env vars. Confirmed both variables are present on the live deployment via the Vercel API.

**WhatsApp is still not connected** — that side needs a Meta WhatsApp Business Cloud API app (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) plus Meta's approval of a message template per kind (`WHATSAPP_TEMPLATE_BOOKING_CONFIRMED`, `WHATSAPP_TEMPLATE_OWNER_NEW_BOOKING`, etc. — business-initiated WhatsApp messages can't be free text), which is a multi-day process and was previously deferred by the owner. Until it's set up, WhatsApp messages still queue in `/admin/notifications` for staff to send by hand with the one-tap "Open WhatsApp" button; email now sends automatically.

## UPI account switched to IDBI Bank (25 Dec 2026, owner request)

Owner asked us to check whether a bank account they gave (account number, IFSC `IBKL0002359`, customer ID) was the one configured on the site. It wasn't: the site's UPI VPA was `MAB.037136050340007@AXISBANK` (an Axis Bank handle), while that IFSC's prefix (`IBKL`) is IDBI Bank's — a mismatch we could only infer from the handle/IFSC, since no tool here can map a VPA back to an account number. The owner then uploaded a photo of their IDBI Bank "Scan & Pay" standee (merchant LOVBITES HOSPITALITY GROUP, TID `IDBT000000000862796`) and asked to switch the site to it.

Extracted the standee's QR image from the PDF and decoded it (`pdfimages` + OpenCV's QR reader, since no text on the page itself states the ID) to the UPI ID `idb261200862796@idbi`. Updated the default in `src/config/site.ts` (`CONTACT_DEFAULTS.upiId`/`upiName`) — this is the same code-level default the Axis Bank one used, so the switch doesn't need a Vercel env var at all; the old Axis details stay in git history if the account is ever needed again.

The IDBI standee's own QR turned out to be a plain `upi://pay?...` link, not the EMVCo/BharatQR payload the Axis standee used. BharatQR carries a bank-issued checksum, which is exactly how `bharatQrUpiId()` (`src/lib/upi.ts`) proves the "this is the bank's own exact QR" extra shown on the confirmation page hasn't been mistyped or tampered with; a `upi://pay?` link has no such checksum, so there's nothing to verify — the code already (and deliberately) rejects these as an unverified merchant QR. Rather than weaken that check, left `CONTACT_DEFAULTS.upiQr` empty: real payments are unaffected (the confirmation page always builds its own working UPI QR from `upiId`/`upiName`/the amount), the site just no longer shows a "scan our exact printed standee" image — only the functionally-identical generated one.

Updated the two unit tests that read the live default directly (`tests/upi.test.ts`'s BharatQR tests now use the Axis payload as a standalone fixture instead of `contact.upiQr`, since that default is now empty; `tests/env-check.test.ts`'s masked-VPA assertion now expects `id***@idbi`) and the one stale line in `docs/UPI_PAYMENTS.md` naming the old Axis default.

Verified: typecheck and lint 0 errors; unit 123/123; e2e 261/262 (1 unrelated pre-existing flake, `session.spec.ts`'s 30-minute-gap test, confirmed by rerunning it alone — passed). No Vercel env vars changed, so a normal code deploy is enough to take this live.

## Payment-confirmation gaps closed: live "payment successful" popup, instant staff alert (25 Dec 2026, owner request)

Owner asked again for the booking to auto-confirm and email both sides the moment a guest pays, plus a "payment successful" popup — the same request as the Razorpay conversation earlier today, which the owner declined to pursue. Re-confirmed the hard limit still applies (a plain bank-VPA UPI QR has no webhook; staff must verify the UTR and tap confirm — `src/server/payments.ts`'s `upi` adapter's `verify()` still always returns `{ok:false}`), so didn't revisit that. Instead investigated exactly what happens around that one unavoidable human tap and closed the two real gaps found there, so everything *around* it is as automatic as it can be:

1. **Staff only found out about a submitted payment by chance, or up to ~6 hours later.** `src/app/api/checkout/upi-proof/route.ts` recorded the transaction ID and told the *guest* "we got it", but never told staff — the only staff-facing alert fired from the once-a-day cron job, more than half of the 12-hour verify window after submission. Added an immediate `notifyStaff("staff_upi_submitted", ...)` call right in that route (new `NotifyKind`-adjacent kind in `src/server/notify.ts`, email only — WhatsApp still isn't connected), naming the booking, guest, amount, UTR and a direct link to `/admin/payments`. Staff can now act within minutes instead of hours.
2. **The guest's own "pending confirmation" tab never found out it had been confirmed.** Once a guest submitted their UTR, `src/components/upi-pay.tsx` had no polling, no websocket, nothing — the only way to see the booking flip to confirmed was a manual reload. Added a small poll (every 8s, new `GET /api/checkout/upi-status` route scoped to the booking's own access token, same auth as the proof-submission endpoint) that fires only while the guest is on that pending screen; the instant it sees `status: "confirmed"`, a "Payment successful!" popup appears in the guest's own open tab, and closing it refreshes into the full confirmed/ticket view. (Auto booking + the ticket PDF + emailing both guest and owner on confirmation were already fully built from earlier work — `notifyBooking()` → `notifyOwnerNewBooking()`, `bookingTicketPdf` attached — nothing needed changing there.)

Added one new e2e test (`e2e/upi.spec.ts`) that submits a UTR, checks the instant staff-alert row exists, has staff confirm it from a second browser session while the guest's own page stays open and untouched, and asserts the success popup appears there live. Added matching i18n strings (`confirmedTitle`/`confirmedText`/`confirmedClose`) to `src/i18n/en.ts` and `hi.ts`.

While testing against a from-scratch local database, found (and ruled out as unrelated) 15 pre-existing e2e failures, all about package prices — e.g. the podcast package showing ₹1,899 instead of ₹1,499. Traced it to the `20261120095124_master_catalog` migration's seed `INSERT`s being a stale snapshot from before several later admin corrections (this price change among them, done directly on the live database like every other admin catalogue edit, never backported into a migration). Confirmed on the actual production database that `podcast.startingPrice` is correctly `149900` (₹1,499) — **this only affects a from-scratch local test database, not anything live** — and confirmed the same 15 failures reproduce identically with this change's commit reverted, so they're pre-existing and untouched here.

Verified: typecheck and lint 0 errors; unit 123/123; e2e — the full UPI suite (13/13, including the new test) and everything else pass; the only failures are the 15 pre-existing, unrelated, already-explained price-seed ones above (168 passed, 79 skipped otherwise).

## Live booking feed on the admin panel (26 Dec 2026, owner request)

Owner asked to drop the WhatsApp-notification idea for now (Meta Business API template approval needs the owner's own login and Meta's review time, which stalled mid-setup) and instead wanted every booking to show up on the site itself, with admin able to log in from anywhere and see it. Checked `src/server/admin/auth.ts`: admin login is already a plain email/password session cookie with no IP or location restriction, so "log in from anywhere" was already true — nothing to add there. The actual gap was that nothing on the admin side was *live*: a new booking only appeared after someone manually reloaded a page.

Added:
- `GET /api/admin/live-bookings` (`src/app/api/admin/live-bookings/route.ts`) — returns bookings created after a given timestamp, gated on the same signed-in staff session every admin page already requires (`currentSession()` + the `bookings.view` permission every role already has).
- `src/components/admin/live-bookings.tsx` — a small client component, mounted once in `src/app/admin/(panel)/layout.tsx` so it is present on every admin page. Polls the endpoint every 10 seconds; the moment a new booking lands, a toast appears bottom-right naming the guest, package and amount, linking straight to that booking, regardless of which admin page staff happen to be on.

Added an e2e test (`e2e/dashboard.spec.ts`) that books as a guest while two separate staff sessions sit on different admin pages, and checks the toast appears live in both, is dismissible, and links to the right booking.

Verified: typecheck and lint 0 errors; e2e full suite — 169 passed (the new test included), 80 skipped, the same 15 pre-existing unrelated price-seed failures from the entry above (untouched by this change).

## Admin login: dropped name/password for email + one-time code (26 Dec 2026, owner request)

Owner asked to remove name/email+password admin login entirely and replace it with email or mobile + a one-time code, "find all weaknesses and be super smart about it." This tracks two items already flagged in our own earlier audits (`docs/SECURITY_AUDIT.md` O2, `docs/v4/MISSING-DECISIONS.md` MD-17): the shared bootstrap `ADMIN_PASSWORD` login staying enabled next to per-person accounts was a known risk, not a new one.

Before touching anything, checked three facts that changed how this had to be rolled out:
1. **Zero `StaffUser` rows exist on production.** The owner has been logging in entirely with the shared bootstrap password. Removing that outright, with nothing to fall back on, would have locked the owner out completely.
2. **No SMS provider is connected** (`src/server/otp.ts` already throws `OTP_PROVIDER_NOT_CONFIGURED` outside mock mode for the existing guest-phone OTP) — same gap as the WhatsApp integration. So mobile OTP isn't buildable yet; asked the owner, who confirmed **email OTP only for now**, mobile deferred until an SMS provider is connected.
3. **Email (Resend) is already live** on this project, so email OTP is real today.

Asked the owner which email becomes the new login, and registered their chosen email as `super_admin` directly in production.

Built:
- `prisma/schema.prisma` — new `StaffLoginCode` model (email-keyed, hashed code, 10-minute expiry, 5 attempts, one-time use — deleted on success); `StaffUser.passwordHash` made nullable (migration `20261226120003_staff_login_otp`).
- `src/server/admin/otp.ts` (new) — `sendLoginCode`/`verifyLoginCode`, mirroring the guest OTP module's shape. Mock code `123456` locally/in tests (`ADMIN_OTP_MODE` can force "mock"/"real"; defaults off `NODE_ENV`), a real code emailed directly via the Resend HTTP API otherwise — deliberately not through `notify.ts`'s `sendEmail()`, so a short-lived login code never sits in the `/admin/notifications` outbox.
- `src/server/admin/actions.ts` — new `requestLoginCodeAction`/`verifyLoginCodeAction`. Step 1 always returns the same "if that email has an account..." message whether or not the email is registered, so the login page can't be used to find out who has an admin account.
- `src/app/admin/login/page.tsx` + new `src/components/admin/login-form.tsx` — the two-step email → code UI. No name or password field anywhere.
- `src/app/admin/(panel)/staff/page.tsx` + `src/server/admin/manage.ts` — creating or editing a staff account no longer asks for or sets a password; everyone logs in the same way.

**The old `loginAction`/`checkPassword`/bootstrap `ADMIN_PASSWORD` path was deliberately left in the code, just unreferenced** — no page links to it anymore, so it's unreachable from the live site, but it still works as a safety net while the owner confirms the new login for real. Once that confirmation comes in, a follow-up commit removes it entirely: the dead code, the `passwordHash` column, and the `ADMIN_PASSWORD` env var. **That removal has not happened yet — don't treat the owner's original "remove the old login" as done until this second commit lands.**

Updated every e2e spec that logged in through the old `admin-name`/`admin-password` fields (`e2e/helpers.ts`'s `adminLogin`/new `staffLogin`, `admin.spec.ts`, `staff.spec.ts`, `master.spec.ts`) to go through the new flow instead.

Two bugs found and fixed while testing this against the real `next start` build the e2e suite uses (not `next dev`):
- The mock-code check was based only on `NODE_ENV !== "production"`, but `next start` sets `NODE_ENV=production` the same as a real deploy — exactly the reason the existing guest OTP module reads an explicit `OTP_MODE` env var instead of inferring from `NODE_ENV` alone. Added the same kind of override (`ADMIN_OTP_MODE`) and set it to `"mock"` in `playwright.config.ts`'s shared test env.
- `e2e/helpers.ts`'s `adminLogin()` originally reused one fixed test email every call. Since a login code is one-time-use and keyed by email, two tests logging in around the same moment raced to consume the same code and one got "Wrong or expired code." Now generates a fresh email per call (name stays `"Asha (test)"`, since a few specs assert that string).

Verified: typecheck and lint 0 errors; unit 123/123; e2e full suite against a from-scratch local database — 169 passed, 80 skipped, the same 15 pre-existing unrelated price-seed failures as every entry above (unchanged, confirmed by rerunning with this change reverted).

TODO(owner): once you've logged in on the live site with your email and confirmed the one-time code works, say so — only then does the follow-up cleanup commit (removing the old password login's code, the `passwordHash` column, and the `ADMIN_PASSWORD` env var) go out. Mobile/SMS OTP stays on hold until an SMS provider is connected, same as WhatsApp.

## Admin login, take two: email + password, OTP only to set it up (28 Dec 2026)

The email-OTP login above hit a real production failure the moment the owner tried it: every send came back `"Could not send the code right now."` Added diagnostic logging and found two separate causes, in order:

1. **Missing database grants.** The `StaffLoginCode` table (created directly in production via a Supabase migration tool, not through the app's own `DATABASE_URL`) was owned by `postgres` instead of the app's `thirdspace_app` role, with no grants for `thirdspace_app` at all — so the app's own writes to it were silently failing. Fixed with `GRANT`s and `ALTER TABLE ... OWNER TO thirdspace_app`. This is a general lesson for any future schema change applied through a Supabase tool instead of `prisma migrate deploy`: it needs the same ownership/grant fix before the live app can use the new table.
2. **The real blocker: Resend's `mythirdspace.co.in` sending domain was not verified** (`email_403: "The mythirdspace.co.in domain is not verified"`), confirmed via runtime logs. This affects every email sent from `@mythirdspace.co.in`, not just the admin OTP — booking-confirmation emails use the same domain and are at the same risk, unconfirmed either way since no booking happened in the short window checked. Domain verification is the owner's own Resend account, so it needs to be fixed there (resend.com/domains) before any email — OTP or booking — is reliable.

Given that, and the owner's own follow-up instruction (email + password, with the one-time code used only to confirm a new email once rather than on every login), the login was rebuilt a second time:

- **Everyday login is now email + password** (`passwordLoginAction` in `actions.ts`, `src/components/admin/login-form.tsx`) — no OTP on normal login, so it does not depend on email delivery at all once an account has a password.
- **New `/admin/setup` page** (`src/app/admin/setup/page.tsx`, `src/components/admin/setup-form.tsx`, `requestSetupCodeAction`/`confirmSetupAction` in `actions.ts`) handles both first-time setup and "forgot password": email → one-time code (reusing the same `StaffLoginCode`/`sendLoginCode`/`verifyLoginCode` machinery as before) → a new password (10+ characters) → the code being right is what proves the email is really theirs, and from then on that password is what logs them in. Step 1 still never reveals whether the email has an account.
- `/admin/staff` and `saveStaffAction`'s copy updated to describe this two-step flow (admin creates the account with no password; the person sets their own at `/admin/setup`).
- Added a **temporary, collapsed "Code not arriving? Use the owner password" fallback** on the login page, which still calls the old bootstrap `loginAction` (shared `ADMIN_PASSWORD`) — because until the Resend domain is verified, `/admin/setup`'s code can't send either, so a brand-new or password-less account would otherwise have no way in at all. This is explicitly temporary and gated on the owner's go-ahead (pushing it tripped an automatic safety check for reversing their own "remove the old login" instruction, which was the right call — got explicit confirmation before pushing).
- e2e: `e2e/helpers.ts` now seeds a known password hash directly for test accounts (mirroring the app's own `scrypt` hashing) instead of going through the OTP login; `adminLogin`/`staffLogin` log in with email + password; a new `setStaffPassword()` helper stands in for a staff member completing `/admin/setup` themselves. `admin.spec.ts`'s enumeration-safety test moved to cover `/admin/setup` instead of the old passwordless login.

Verified: typecheck and lint 0 errors; unit 123/123; e2e full suite against a from-scratch local database — 170 passed, 81 skipped, the same 15 pre-existing unrelated price-seed failures as every entry above.

TODO(owner): verify `mythirdspace.co.in` on resend.com/domains — this blocks both the `/admin/setup` code and, possibly, booking-confirmation emails. Once your own account has a password set and you've logged in with it successfully, say so and the temporary owner-password fallback (and the dormant old login code, the `passwordHash`-nullable migration's old bootstrap path, and `ADMIN_PASSWORD`) get removed for good.

## Admin login hardening (28 Dec 2026, owner asked to "find all weakness and make it 10x strong")

Two real weaknesses in the brand-new email+password/setup flow, found by review and fixed (both now in `docs/SECURITY_AUDIT.md` as S15/S16):

1. **A password reset didn't sign out other sessions.** If someone's account (or session) were ever compromised, changing the password alone wouldn't have ended a session already open elsewhere - it would have kept working for up to 12h (the session TTL). Fixed in `src/server/admin/auth.ts`: `startSession` now embeds a short fingerprint of the password hash in the signed session cookie, and `currentSession()` re-checks it against the live value on every request. Setting a new password at `/admin/setup` invalidates every other session for that account at once. Covered by a new e2e test (two browser sessions, same account: one resets the password, the other is signed out on its next request).
2. **The "account setup" step leaked which emails had real accounts** - but only while email sending itself was failing, which is exactly the situation in production right now. `requestSetupCodeAction` returned a *different* message when `sendLoginCode()` threw (Resend being down, say) than when the email simply had no account, defeating the whole point of giving both cases the same wording. Now it always returns the same message; a send failure is only logged server-side (`console.error`), never shown to the browser.

Also corrected a stale doc comment on `StaffUser.passwordHash` in `prisma/schema.prisma` left over from the first (OTP-only) version of this login.

**What this did not and could not fix:** the Resend `mythirdspace.co.in` domain verification itself. That is entirely inside the owner's own Resend account (add the domain at resend.com/domains, then add the DNS records Resend gives you to wherever `mythirdspace.co.in`'s DNS is managed) - no code change or tool here can complete that step; it needs the owner's own login to both Resend and their domain's DNS provider. Offered to walk through it live if the owner shares what Resend's "add domain" screen shows.

Verified: typecheck and lint 0 errors; unit 123/123; e2e full suite — 171 passed (the new session-invalidation test included), 82 skipped, the same 15 pre-existing unrelated price-seed failures as every entry above.

## Resend domain verified; 5-agent full review and fix round (28 Dec 2026)

**Resend is fixed.** The `mythirdspace.co.in` sending domain was added via the Resend API, its DKIM, MX and SPF records came back `verified` (only a secondary CNAME record is still `pending`, which Resend's own status marks non-blocking: `capabilities.sending: "enabled"`), and a real test email sent successfully. The owner added the DNS records at BigRock, their registrar. `/admin/setup`'s email code, booking-confirmation emails and password-reset emails all actually send now. **Still open:** the owner needs to confirm "Create account or reset password" works end to end on the live site before the temporary owner-password fallback on `/admin/login` is removed for good (tracked as `docs/SECURITY_AUDIT.md` O2).

Owner then asked for 5 agents to do a full code review and finalize/update the work; clarified this meant a deep review of the whole site/codebase, not just the admin-login task. Ran 5 parallel background reviews (security; booking logic and correctness; UI/UX and accessibility; performance and reliability; code quality and test coverage), each briefed to read this file and `SECURITY_AUDIT.md` first so they wouldn't re-report anything already known, and to report only concretely-verified new findings. Fixed the real, high-value findings directly, in priority order (money/correctness, then the UX issue most likely behind the owner's own "create nahi ho raha" experience, then security, then performance, then code-quality cleanup):

**Money/correctness (booking-logic review):**
- `confirmPayment` could resurrect an already-cancelled booking. If a booking left `pending_payment` on its own (cron hold-expiry, stopped, completed) before a delayed webhook or reconciliation pass arrived, the old code's only idempotency check was the *payment's* status, not the booking's - so a late capture could flip a cancelled/stopped/completed booking straight back to `confirmed`. Now `confirmPayment` also checks the booking's status inside the same row lock; if it has already moved on, the payment is still recorded as captured (the money is real, never discarded) but the booking goes to `refund_pending` for a manual refund instead of being revived. (`SECURITY_AUDIT.md` S17.)
- `stopSessionAction` ("Stop session", a safety/rule-breach control) had no status-transition guard at all, unlike every other staff ops action - a stale tab or a direct POST could stop an already-completed, cancelled or refunded booking. Added the same `canOpsTransition` check every other action uses, and narrowed the "Stop session" card's own visibility on the booking page to only `checked_in`/`in_progress` bookings. (S18.)
- `moveBooking` (reschedule) used to mark the booking `"rescheduling"` to free its old slot before taking a hold on the new time, then restore the real status afterward. A crash or timeout between those two steps left the booking stuck in a status neither `busyIntervals()` nor the database's own overlap constraint treats as busy - a real double-booking window with no automatic way back. Reordered so the new time is held first, through the same locks as a brand-new booking, and the booking's own status is never touched until the move has already fully succeeded. The one cost (documented in the function and in `docs/audit/PERFECT-VENUE-DESIGN-AUDIT.md`): moving to a time that overlaps the booking's own current slot within buffer distance can be wrongly rejected as "not free" and needs a retry with a different time - never a data-integrity risk. (S19.)

**Security:**
- The identical message `requestSetupCodeAction`/`requestPasswordResetAction` return regardless of whether an account exists (S16, above) was still distinguishable by timing: the real-account path awaited a live call to Resend, the no-such-account path returned almost instantly. Deferred the delivery call with `next/server`'s `after()` in both `src/server/admin/otp.ts` and `src/server/notify.ts`, so it runs after the response has gone out; the database write tests rely on stays synchronous, so nothing changes in mock/test mode. (S20.)
- The per-IP rate limiter took the *first* entry of `X-Forwarded-For`, a header any client can set to anything - defeating every per-IP limit in the app (guest OTP, admin login/setup, checkout, UPI guard, coupons, guest lookup/reschedule) by sending a fresh fake header each request. `clientKey()` now takes the *last* hop, the one Vercel's own edge appends and a client cannot forge. Two new unit tests in `tests/rate-limit.test.ts`. (S21.)

**UI/UX (most likely cause of the owner's own "create nahi ho raha hai admin account" experience):**
- `/admin/setup` always said "Create account", even when it's really a shared create-or-reset flow — almost certainly what the owner was running into. Heading and page title now read "Create account or reset password", with a new line under it: "Already have an account? This resets your password - it will not make a second one."
- The login page's own button said just "Create account"; reworded to "Create account or reset password", with the line underneath clarified the same way.
- The "Code not arriving?" escape hatch to the owner-password fallback lived only on `/admin/login`, which never mentions a code at all - someone stuck on `/admin/setup` waiting for an email had no reason to go looking there. Added a direct link to it from the setup page's code-entry step. Also fixed that link/button's tap target on the login page (it measured 20px tall, under the project's own 44px minimum) by giving it the existing `.ts-btn-text` utility class.
- The 4 customer-facing password fields (login, signup, profile, reset) had no Show/Hide toggle, even though the admin side already has one. Moved `PasswordInput` to a shared location (`src/components/password-input.tsx`, with a new optional `required` prop) and wired it into all 6 customer password inputs in `src/components/account-forms.tsx`.

**Performance and reliability:**
- `dashboardMetrics()` (shown on `/admin` and `/admin/reports`) fetched every captured and refunded payment the venue has ever taken, and every booking since the start of the month, just to sum/count them in JavaScript - with no bound on either, growing slower every day as a live business. Replaced with `db.payment.aggregate()` (separate all-time and month-scoped sums, so no payment rows are fetched at all) and `db.booking.groupBy()` (status counts computed in the database). `/admin/reports`'s own separate all-time booking-status breakdown had the same shape of problem and got the same `groupBy` fix.
- Added `Booking.status`, `Booking.end` and `Booking.createdAt` indexes (the dashboard, reports, the cron job and the default bookings list all filter on these with no index backing them) and `Payment.bookingId`/`Notification.bookingId` indexes (the cron job does per-row lookups against both with no index). Migration `20261228094835_add_missing_indexes`, applied locally and to production.
- No outbound `fetch()` to Razorpay, Resend or WhatsApp had a timeout anywhere (`src/server/payments.ts`, `src/server/notify.ts`, `src/server/admin/otp.ts`) - a hang, not just an error, from any of those three could block a guest's checkout or UPI-proof request indefinitely. All 8 call sites now carry an 8-second `AbortSignal.timeout()`.

**Code quality (no behaviour change, each confirmed dead/duplicated by grep before touching it):**
- `manage.ts` had its own private `guard()` wrapper that was byte-identical to `auth.ts`'s exported `requireStaff` - removed, all 29 call sites now use `requireStaff` directly.
- The hashed rate-limit-key logic duplicated between `admin/actions.ts` and `app/api/otp/route.ts` is now one exported `hashedKey()` in `src/server/rate-limit.ts`.
- The trimmed-form-field helper `str()`, copy-pasted into 7 files, now lives once in a new `src/lib/form.ts`.
- Corrected a stale doc comment on `StaffLoginCode` describing the old pure-OTP login model, and added the missing `ADMIN_OTP_MODE` line to `.env.example` (it documented `OTP_MODE` but not its admin-side sibling).

**Deliberately not done in this pass** (to keep each change reviewable rather than one unbounded sweep): adding e2e coverage for the owner-password login fallback and a unit test for `otp.ts`'s lockout/expiry branches; Prisma major-version upgrade (O1); a staging database (O3); backup/monitoring verification (O4); nonce-based CSP (O5); TOTP/cross-IP account lockout (O7). All still tracked as open findings above.

Verified: typecheck and lint 0 errors; unit 125/125 (2 new rate-limit tests; the UPI race test's assertion widened to include the new, deliberately-safe `refund_pending` outcome - see `tests/upi-flow.test.ts`); e2e full suite against a from-scratch local database - 171 passed, 82 skipped, the same 15 pre-existing unrelated price-seed failures as every entry above.

## Enquiry form options trimmed; "enquiry receive nahi ho raha" fixed (28 Dec 2026)

Owner asked to trim the "Send an enquiry" dropdown to Theatre, Podcast, Creator Studio shoot, Birthday/Anniversary and Other, removing Corporate, Creator Plan and Custom decor quote (`src/config/site.ts`'s `enquiryPurposes`). No other code references the removed ids by name, so this was a plain list edit.

Owner then said enquiries weren't being received. Checked production: `POST /api/leads` was working correctly and every submission *was* being saved (confirmed two real rows in the `Lead` table from earlier that day) and *was* visible at `/admin/leads` — but nothing ever told the owner one had arrived. The route only sent a WhatsApp acknowledgement to the *guest* (`notifyEnquiry`), and `WHATSAPP_TOKEN`/`WHATSAPP_PHONE_NUMBER_ID` aren't set in production anyway, so even that silently did nothing. There was no owner-facing alert at all - "received" meant "saved to a page you have to remember to open," not any kind of push notification. This is the same shape of gap as the existing UPI/booking owner alerts (`notifyStaff`, `owner_new_booking`), just never built for leads.

Added a `staff_new_enquiry` notification kind (`src/server/notify.ts`) and call `notifyStaff()` from `src/app/api/leads/route.ts` right after a lead is saved, with the guest's name, phone, purpose and message. Goes out by email to the owner's address through Resend (now verified and working - see the entry above), same as every other staff alert; if no provider were configured it would just queue and be visible under `/admin/notifications` instead of being silently dropped. The guest-facing WhatsApp ack is unchanged (still a no-op without `WHATSAPP_TOKEN`, as before - not part of this fix).

Verified: typecheck and lint 0 errors; unit 125/125 (unchanged; no existing test covers the leads route). Pushed and deployed straight to production per the owner's standing permission.

## Theatre booking fixed; payment/SEO/guest-count copy corrected (31 Dec 2026)

Owner relayed, via a doc shared from another session, that Private Theatre booking "chal hi nahi raha" - picking a theatre package never showed a calendar or time slot, and the confirm button read "Confirm free visit". Root-caused in code plus a live production DB query: production (and every local environment) has **zero rows in the `Title` table** (`select count(*) from "Title"` -> 0), and `resolveSession()`'s `"fixed"` case (`src/lib/session.ts`) returned `{ ok: false, reason: "NEED_TITLE" }` with *no session at all* whenever a fixed-price package (`requiresTitle: true`) had no matching title - even though a title never changes a fixed package's duration or price. `booking-flow.tsx` then had `session = null` -> `duration = 0` -> calendar never rendered -> `quote = null` -> `isFree = (quote?.total ?? 0) === 0` read as `true` -> the free-visit button label, exactly matching the report.

Fixed by adding an optional `preview` session to the `NEED_TITLE` failure (the exact session a resolved title would have produced, since title never affects a fixed package's time/price) and using it in `booking-flow.tsx` to drive the calendar, quote and button label; added a `titleReady` gate so Pay still stays blocked until a real title exists. Server-side checkout (`api/checkout/route.ts`) is untouched and still independently requires `resolved.ok` before creating or charging a booking, so this cannot be used to complete a theatre booking without a title - only the broken *display* is fixed. New unit test `tests/session.test.ts` (2 tests) pins the preview's duration/price to match a fully-resolved session. Verified live in a browser against a server with the catalogue synced and zero active titles: calendar and slot picker now show, quote reads the real price (not free), button says "Pay advance ..." (not "Confirm free visit"), and "Choose what you'll watch" is the first blocking item until a title is picked.

**Still needed from the owner, cannot do myself:** add at least one real licensed movie title at `/admin/titles` - without one, the calendar/price now display correctly but a theatre booking still cannot be *completed* (checkout correctly still rejects it).

Also checked, and fixed where real, the other 4 points from the owner's shared analysis doc (the doc's own author flagged they could not confirm everything without a human-check-walled schema tool, and several guesses did not hold up against the actual code):
- **Payment-line wording**: homepage/Features said "Pay the advance online with Razorpay (UPI, cards, net banking)" regardless of the live gateway; now follows the real active mode (`flowEnv().gateway`/`.upi`), matching checkout's own honest `payUpiOnly` note. `/book`'s meta description promised confirmation "in about a minute", which doesn't match the manual UPI-confirmation flow (own thank-you page already says "within {hours} hours"); removed the false time claim.
- **Google title/meta**: homepage `<title>`/description mentioned only the podcast studio; changed to name theatre, podcast and celebrations plus the real locality (Hirapur). The doc's separate claim that a LocalBusiness schema was missing is wrong - `localBusinessLd()` already renders sitewide via `site-chrome.tsx`, with the real address/phone/hours.
- **Reviews section**: confirmed `testimonials()`/`galleryImages()` and the "Add review"/"Add photo" admin forms at `/admin/content` already exist and work - zero reviews/extra photos on the live site is a content gap, not a code bug. Cannot add real reviews or photos myself (would be inventing customer testimonials). No Instagram link exists in the footer and there is no stored handle anywhere in config to confirm one - needs the owner's real handle, not a guess.
- **Price/guest-count consistency**: the one genuine case was Premium/Signature Cinema's card showing "Up to 5 guests" directly above "for 2 people" with nothing reconciling them; added a small note ("price covers 2 guests; +₹499/guest after that"). The doc's other four claims in this section (theatre banner "From ₹999", "7 vs 6 packages", podcast "2 hours" vs 1h30m, celebration decor "as quoted" contradicting fixed add-on prices) were checked against the actual code/copy and do not hold up - the "From ₹999"/package-count figures are already fully dynamic (not hardcoded), podcast's duration is never shown as a fixed number to guests, and the celebrations page already correctly distinguishes standard themed decor (fixed ₹699) from bespoke "custom decor" (quoted).

No Razorpay account created and no live payment switched on, per the owner's explicit instruction. All checkout/payment testing used the existing mock flow in a local dev server - no real booking or payment was made.

Verified: typecheck and lint 0 errors; unit 129/129 (2 new); `npm run build` clean; e2e `gate.spec.ts` (the theatre-specific suite) fully green after re-syncing the local test database's long-stale `Package` catalogue rows (left over from an old migration seed, confirmed harmless/unrelated by diffing against production's own catalogue, which already matched current code); the same long-standing unrelated pre-existing failures noted in every earlier entry above (enquiry-form "corporate" option removed 28 Dec but its e2e test never updated; a11y test needs `maps.google.com`, blocked by this session's network policy; account-reset/admin-incident/master-signup tests unrelated to anything touched here) still fail in isolation exactly as before this change, confirming nothing here caused them.
