# THIRD SPACE: website weakness audit and fixes (2026-12-02)

Method: a measured pass over 14 key pages on a production build at phone size (390 px, 2x), plus a read of the home page section by section, the code, the copy, the tests and the open-risk lists. Numbers below are measured, not estimated. "10x" is not a measurable claim; this file says exactly what was weak, what changed and what is still open.

## Baseline (measured before the changes)

| Check | Result |
|---|---|
| LCP / CLS on 14 pages (phone, local) | 0.08 to 1.0 s / 0.000 everywhere |
| Page weight, requests | 190 to 312 KB, 24 to 34 requests per page |
| Images without alt text | 0 |
| H1 per page | 1 on every page |
| Structured data | LocalBusiness on every page, FAQ where relevant |
| Canonical link | missing on the home page only |
| Meta description length | 51 to 55 characters on About, FAQs, Book (target 110 to 160) |
| Share image | one global image for every page |
| **Home page height** | **16,725 px on a phone (about 20 screens), 11,900 px on desktop** |

Speed, accessibility structure and layout stability are already strong. The weaknesses are in structure, honesty of copy, trust and the things that need the owner.

## Weaknesses, one by one

### W1. The home page repeats itself (conversion and attention)
- Evidence: the same three services appear five times: "Choose your space" cards, three experience rows, "Popular packages", the price table and "INSIDE THIRD SPACE". On a phone that is about 20 screens before the footer.
- Why it hurts: repetition makes a visitor scroll past what they already know; the booking button is far from the end of the page; mobile is most of the traffic for a venue in Dhanbad.
- Fix (done): removed the "Popular packages" block (pure duplicate of the cards, and it carried the Birthday card); the three experience rows are now shown from tablet width up (on a phone the cards already carry the same pictures); each service card has a "Learn more" link to its page; a "See all prices" button now sits under the price table.
- Result: phone height 16,725 px to 13,402 px (-20%); desktop 11,900 px to 11,213 px (-6%).
- Still open: the price table and the "INSIDE THIRD SPACE" row still repeat the rooms; the owner may want the home page cut further (see "Next sprint").

### W2. Promises the site cannot keep yet (trust and consumer-law risk)
- Evidence: steps, trust strip and feature text said bookings are confirmed "on WhatsApp and email, right away". The WhatsApp and email providers are not connected (messages are only queued).
- Fix (done): English and Hinglish copy now says only what is true: booking ID shown right away with a QR ticket for the door, kept in My Booking. The confirmation page already tells the truth about what was sent.
- Still open (owner): connect WhatsApp Business and Resend, then the original wording can return.

### W3. Search and sharing (SEO)
- Evidence: no canonical on the home page; very short descriptions on About, FAQs, Book; every page shared the same preview image.
- Fix (done): canonical on the home page; new 110 to 160 character descriptions for Book, Podcast, About, FAQs, Gallery in English and Hinglish; page-specific share images for Podcast Studio, Content Creation, Gallery and Pricing (headline, line, the room picture, the logo).
- Test added: canonical on 10 key pages, description length 75 to 170, each share image answers with a PNG.
- Still open: structured data for each service and price (Service and Offer), Hinglish pages have no URL of their own (language is a cookie, so search engines only see English), Google Business Profile.

### W4. No social proof
- Evidence: no published reviews or ratings. The mechanism exists (guest feedback, staff publish with consent), but there are no guests yet.
- Rule kept: no invented reviews, ratings or logos.
- Plan (owner): after the first visits, ask every guest for feedback; publish consented reviews; add the Google Business Profile rating once it exists.

### W5. A real accessibility defect found by the tests
- Evidence: on the admin Slots page, a schedule bar marked as an image contained links to bookings (axe "nested-interactive"). It only appears when a day has bookings, so it hid until today.
- Fix (done): the bar is now a labelled group.

### W6. A fragile test
- Evidence: the staff test created an account named "Ops Staff" each run; on a database that is reused, the test picked an older run's account and failed. Also, resetting the test database silently failed while old servers were still running.
- Fix (done): the test uses a unique name per run. Note for the team: stop `next start` before dropping the test database.

### W7. The pictures are concept images, not the venue (biggest trust risk)
- Evidence: the hero, cards, rows and gallery are AI-generated concept visuals (registered in `docs/ASSET_LICENCES.md`). A guest who arrives and sees a different room loses trust, and consumer-protection rules treat misleading imagery seriously.
- Done so far: nothing claims they are real photos in the text; film title cards and a watermark were removed.
- Owner: replace them with real photos after the shoot (`docs/IMAGE_SIZE_SHEET.md`), or add a small "Concept visual" note until then.

### W8. Legal copy still marked "draft under legal review"
- Evidence: policy pages show a draft label. Film licences and the Legal Gate keep the theatre "coming soon".
- Owner: advocate approval; public-performance licences.

### W9. Online payment is not live
- Evidence: Razorpay code is tested only against a fake gateway; the site runs in pay-at-venue mode. The owner has put this on hold.

### W10. Operations (not visible to guests, but they decide whether the site survives a bad day)
- No staging database (previews read the production database), backups not tested, no monitoring or alerts, `CRON_SECRET` not set (so expiry, reminders and reconciliation do not run), 4 high advisories in the Prisma command-line tooling (needs Prisma 7).

### W11. Smaller inconsistencies
- Birthday & Anniversary is gone from navigation, footer, home card and sitemap, but still appears in the home price table, the Pricing page, the enquiry form and the booking flow (it is a booking feature; removal is the owner's call).
- Share-image links use the configured site address; set `NEXT_PUBLIC_SITE_URL` (or the real domain) in production so shared links never point at a preview address.

## What was changed (files)

`src/app/(site)/page.tsx`, `src/components/mode-services.tsx`, `src/i18n/en.ts`, `src/i18n/hi.ts`, `src/lib/og.tsx` (new), `src/app/(site)/{podcast-studio,creative-studio,gallery,pricing}/opengraph-image.tsx` (new), `assets/og/*.jpg` (new, `scripts/make-og-assets.mjs`), page metadata for About, FAQs, Gallery, `src/app/admin/(panel)/slots/page.tsx`, `e2e/assets.spec.ts`, `e2e/master.spec.ts`, `e2e/staff.spec.ts`.

## Verification

Typecheck, lint and production build clean. 46 unit and 117 end-to-end tests pass, 0 fail (fresh database). Not changed: booking logic, pricing, payments, authentication, database.

## Next sprint (needs a decision or an input)

1. Owner: real photos (or the "Concept visual" note), final logo usage sheet.
2. Owner: connect WhatsApp and email; set `CRON_SECRET`; approve a staging database.
3. Owner: decide whether to cut the home page further (merge the price table into one "From" strip) and whether to retire the celebration offering fully.
4. Engineering (can start now): Service and Offer structured data, separate Hinglish URLs, Lighthouse in CI, a visible "last updated" on policy pages.
