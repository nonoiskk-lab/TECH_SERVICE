# Booking-only mode

Switch: environment variable `SITE_MODE=booking` (read at request time by `src/proxy.ts`, header, footer and sitemap). Unset it, or set anything else, and the full marketing site returns. Nothing was deleted.

## What guests see in booking-only mode

- `/` opens the booking flow (`/book`). Every marketing page (rooms, pricing, gallery, creator plans, celebrations, about, FAQs, the SEO pages, `/watch`) redirects with a temporary 307 to `/book`. `/visit` goes to `/contact` (address, hours, phone).
- Header: logo, language toggle, Book, and a menu with Book, My booking, Account, Contact, Policies.
- Footer: Book, My booking, Account, Policies, Privacy, Terms, plus address, hours and phone.
- Sitemap lists only `/book`, `/policies`, `/cancellation-refund`, `/privacy`, `/terms`, `/contact`.

## What stays untouched

Staff panel (`/admin`), staff app (`/staff`), every API, payments (Razorpay, UPI, venue), the Legal Gate, my-booking, account, feedback links, WhatsApp button.

## Kept on purpose

Policies, Privacy, Terms, Cancellation and refund, and Contact are legal and payment-provider requirements (a payment provider checks for them) and the guest's proof of rules before paying an advance. Do not remove them.

## Trade-offs to know

- Google can no longer rank room and price pages such as "private theatre in Dhanbad", because they redirect. Fine for ads and Instagram traffic that goes straight to `/book`; not good for organic search. Switch the variable off to bring them back.
- Guests see rooms and prices only inside the booking flow.

## Turn it on or off

Vercel project settings, Environment Variables: `SITE_MODE` = `booking` for the target you want (Preview or Production), then redeploy. Test project: `booking-only` in `playwright.config.ts` (port 3105), spec `e2e/booking-only.spec.ts`.
