# Design system (v6)

**Source.** The owner's document *"Third Space: Cinema Design System Audit & Build Plan"* (2026-11-25). It audits the "Cinema tickets booking app" Figma file and plans a Third Space system from it: warm espresso and amber colours, Poppins, a dark customer app, a light staff dashboard, a component list and ten screens. This page records what was **built in code from that plan**, what was measured, and where the build deliberately differs.

**Credit (CC BY 4.0).** The plan is derived from *Cinema tickets booking app* by Yuriy Apretov (Figma Community, CC BY 4.0). Required credit line: **"Based on Cinema tickets booking app by Yuriy Apretov (CC BY 4.0)"**. No file, image, movie poster or text from that file is in this repository; only the structure of the component list was reused, with new names, tokens and code. The product also uses no Perfect Venue or Skedda asset.

**Status.** Implemented and tested in **orange and white (v6.1)**. **Not yet approved by the owner and not on production** (preview only). The Figma file (the owner's copy of the Cinema file) was not used or checked: the plan says its components and screens were never finished, and this build lives in code.

## 1. Tokens (single file: `src/styles/tokens.css`; machine-readable copy in `docs/v4/DESIGN-TOKENS.json`)

**Colour theme: orange and white (v6.1, owner's request on 2026-11-25).** The plan's *structure* (Poppins scale, spacing, radius, effects, mode colours, components, screens) is kept; its warm espresso and amber **palette is replaced** by white pages and one bright orange. Customer site and staff screens now share the same theme (`.theme-light` is kept as an alias).

Layers: primitives `--p-*` → semantic `--ts-*` (older names kept) and shadcn-style aliases (`--background`, `--foreground`, `--primary`, `--muted`, `--border`, `--input`, `--ring`, `--radius`, shadows) → component CSS in `globals.css`.

| Token | Value | Use |
|---|---|---|
| bg main / surface / raised | `#FFFFFF` / `#FFF8F2` / `#FFEEDD` | page, warm-white band, inputs and lanes |
| border (decorative) / strong | `#F1D9C6` / `#9C7E65` | dividers, cards / inputs and chips (3.3:1 or better) |
| text main / muted | `#1C1410` / `#6A5646` | body / secondary |
| **orange (primary fill)** | `#FF7A1A`, hover `#FF9240`, pressed `#E2620B` | buttons, selected chips, tabs; **text on it is always ink `#1C1410`** |
| orange as text | `#A84300` | links, prices, accents on white (5.3:1 or better) |
| deep-orange band | `#A63500` with white text, `#FFE0CC` muted | statement sections; buttons inside are white |
| mode theatre / podcast / studio | `#E4572E` / `#F2A33A` / `#3FB3A3` | fills; as text `#B5361A` / `#8A5300` / `#0B6E63` |
| positive / warn / negative (badge and text) | `#1A6340` / `#A84300` / `#932A24` | status badges, messages |
| focus ring | `#A84300` (white on the deep-orange band) | keyboard focus |

Spacing `--space-xxs … 3xl` = 4, 8, 12, 16, 20, 24, 32, 48. Radius 6, 8, 12, 16, 24, pill. Effects: `--ts-glow-primary` (amber glow), `--ts-shadow-cover`, `--ts-shadow-card`, glass (`.ts-glass`: translucent surface with a 16 px blur, used by the top bar and sticky bars).

**Type (Poppins, Latin and Devanagari, OFL, via `next/font`, `display: optional`).** Display/L 32/40 bold · Heading H1 24/32 · H2 20/28 · H3 16/24 (semibold) · Body L 16/24 · M 14/20 · S 12/16 · Label/M 14/20 · Label/Button 14/20 · Caption 12/16 · Overline 12/16 uppercase · Price/L 24/32 bold. Classes `.t-display … .t-price`; `h1`–`h4` map to Display, H1, H2, H3. The smallest text anywhere is 12 px (the Cinema file had 6 px text).

## 2. Contrast (WCAG 2.x formula, computed, then enforced by axe on 20 pages)

| Pair | Ratio |
|---|---|
| Text `#1C1410` on white / warm white / raised | 18.2 / 17.3 / 16.0 |
| Muted `#6A5646` on white / warm white / raised | 6.9 / 6.6 / 6.1 |
| Ink on orange / hover / pressed | 7.0 / 8.2 / 5.2 |
| **White on this orange (why fills never carry white text)** | **2.6** |
| Orange text `#A84300` on white / warm white / raised | 6.1 / 5.8 / 5.3 |
| White on the deep-orange band / `#FFE0CC` on it | 6.7 / 5.4 |
| Ink on ember / amber / teal fills | 4.9 / 8.7 / 7.1 |
| UI border `#9C7E65` on white / warm white / raised | 3.8 / 3.6 / 3.3 |

## 3. Components (from the plan's list)

| Plan component | Built as | Notes |
|---|---|---|
| Button (Primary, Ghost; Large 56, Small; Default, Disabled) | `.ts-btn`, `-primary`, `-ghost`, `-lg` | Primary uses ink text on amber; hover glow; pressed amber. Pill radius (one token). |
| Service Card (Theatre, Podcast, Studio) | `ModeServices`, `.ts-service-card` | Mode colour bar; meta; "From ₹"; Book or "Opening soon" while the Legal Gate is closed. |
| Mode Tab | `.ts-tab` in `ModeServices` | All, Theatre, Podcast, Studio; ARIA tabs. |
| Date Chip | `.ts-chip` strip in `BookingCalendar` | Next 14 days; full or unavailable days are disabled. |
| Slot Chip (Available, Selected, Booked, On hold) | `.ts-chip` | `data-status` drives the four states; booked is struck through, on hold is dashed. |
| Package Card (Selected) | `.ts-package-card` | Amber border and glow when selected. |
| Guest Stepper | `.ts-stepper` | Respects the package maximum (4 or 5). |
| Add-on Row | `.ts-option-row` | Checkbox stays visible. |
| Input Field (Default, Focus, Error, Filled) | `.ts-input` | 3:1 border, amber focus ring, `aria-invalid` red. |
| Status Badge (Confirmed, Pending advance, Completed, Cancelled) | `StatusBadge` | Always text, never colour only; used on the customer and admin sides. |
| Booking Card | account booking row | Status badge, manage link. |
| Summary Row | `.ts-summary-row` | Emphasis row for the total. |
| Top Bar | `.ts-topbar` + `.ts-glass` | Public header and staff header. |
| Tab Bar | `TabBar` | Home, Bookings, Profile; phones only, on the account and My Booking pages. |
| Stat Card | `.ts-stat` | Dashboard and daily report. |
| Booking Block (Theatre, Podcast, Studio) | `DayLanes` | Three lanes, blocks in mode colour. |
| Table Row, Sidebar Item | existing admin list and the admin navigation row | Not rebuilt as new components. |
| Payment Method Row (UPI, Card) | **not built** | No online payment method exists until Razorpay is connected. |

## 4. Screens

Customer (orange and white, responsive; the plan's 375 px app layout is the phone layout of the website):
1. **Home**: the headline "Your Voice. Your Space. Your Story.", mode tabs, three service cards, Monthly Creator Plan banner.
2. **Service details**: the existing theatre, podcast and creative-studio pages (restyled; room photo placeholders stay until real photos exist).
3. **Date and slot**: date chips, month calendar, slot chips, price and cancellation summary before the slots.
4. **Package and add-ons**: package cards, guest stepper, add-on rows.
5. **Review and pay**: input fields, summary rows, cancellation policy, declaration; the pay button says what actually happens (pay at venue until Razorpay is connected).
6. **Booking confirmed**: ticket with a **check-in QR** (it encodes the staff link `/staff/<booking id>`, which needs a staff login) and an honest delivery note: it says "sent on WhatsApp/email" only if a message was actually delivered; otherwise it says the confirmation will follow.
7. **My bookings** (account): booking cards with status badges, **plan hours used** with a progress bar, payment history, messages, recordings via the booking page; the mobile tab bar.

Staff dashboard (same theme):
- **Day calendar**: Theatre, Podcast and Studio lanes (`laneOf`: private room is Theatre; creator content is Studio; the rest of the studio is Podcast), stat cards (bookings, advance collected, booked value).
- **Bookings table**: the existing bookings list with status badges and filters.
- **Daily report and checklist** (`/staff/checklist`): projector and audio test, mic and camera test, room sanitisation, recordings backed up and delivered, closing check; who did it and when; a daily report (live bookings, completed, no-shows, incidents, payments received) and an end-of-day note. Stored per day in the `Setting` table (no migration); only today can be edited; every change is audited.

## 5. Where the build differs from the plan (on purpose)

| Plan | Build | Why |
|---|---|---|
| Button Small 40 px | 44 px | The project requires 44 px touch targets (tested). |
| Display 32/40, H1 24/32, H2 20/28 only | Scaled to 48/56, 32/40, 24/32 from 1024 px | The plan defines app sizes; the website has desktop widths. |
| Dark customer theme and light staff theme | One orange and white theme for both | Owner's later instruction (v6.1). |
| Plan palette (espresso, amber) | Orange and white palette | Owner's later instruction (v6.1); ink text on orange fills keeps AA. |
| "Confirmation WhatsApp par bhej di gayi" | Shown only if a message was sent | No messaging provider is connected, so the old text would have been false. |
| Staff scan the QR | QR opens the booking in the staff portal after login | No in-app scanner; any phone camera works. |
| Status colours on tinted badges | Text colours chosen so every badge is at least 4.5:1 on every surface | axe found the first values too light. |

## 6. Verification

| Check | Result |
|---|---|
| Unit and database tests | 46 passed (7 files, incl. lane geometry, checklist state) |
| End to end | 93 passed, 0 failed, 52 skipped by design; two consecutive full runs |
| axe WCAG 2.1 A/AA, serious and critical | 0 on 20 pages in 13 tests: 11 public pages (dark), the signed-in account page, and 8 light staff/admin pages (login plus 7 screens) |
| Layout widths | no sideways scroll at 360, 768, 1024, 1280, 1440 px (public) and 360, 390, 768, 1280 px (staff and admin) |
| CLS and LCP, mobile throttling, 32 page/language combinations | measured again after the colour change: see TESTING_REPORT |
| Typecheck, lint, production build | pass, zero errors |
| `npm audit` | 0 critical, 4 high (Prisma CLI, build time; unchanged); the new `qrcode` package adds none |

Defects found and fixed while building: grid column widened by the date strip (page overflow); heading rules outside the CSS layer overrode Tailwind sizes (admin titles 48 px); staff header too wide on phones (page zoomed out); `dl` with a stray element and a non-focusable scroll region (axe); status badge contrast on tinted backgrounds (axe); date chip accessible name not containing its visible text (axe).

## 7. Not done

- The Figma library (the owner's Figma copy) was not built or synced; this is code only.
- Payment Method Row (needs Razorpay).
- Customer-facing notification delivery is still only as real as the provider connection (none).
- Real photography; the owner has not reviewed the dark theme on a real phone.
- Enquiry owner on the bookings table (the plan lists it; leads have no owner field).

## Update 2026-12-01: body copy under headings is black

By the owner's request, `--ts-text-muted` and `--ts-text-faint` are now the ink colour (`#1c1410`) on white, warm-white, card and bright-orange surfaces (contrast about 17:1 or better). On the deep-orange band they stay light (`#ffe0cc`), because black on that orange would be unreadable. Placeholders in inputs and booked or held time slots keep the softer taupe (`--p-taupe-700`) so they still look different from typed text and available slots.

## v7 (2026-12-03): indigo and white, bold display type, glossy 3D shapes

By the owner's request the site now follows a reference hero (a deep indigo screen, huge bold white type, glossy 3D shapes, white pill buttons, uppercase navigation). Only the look was taken: the shapes are original CSS artwork and the logo is the owner's own. **Rollback:** the orange and white design (v6.1) is commit `8f69e04` on branch `claude/intelligent-ride-aojomq` (`git checkout 8f69e04 -- third-space/src third-space/public`).

| Item | v7 |
|---|---|
| Brand fill | indigo `#5b5ce2` (white text 5.1:1); hover `#4a4bd0`; pressed `#3f3bbf` |
| Text accent on white | `#3f3bbf` (8:1) |
| Surfaces | white, cool white `#f6f5ff`, raised `#ecebff`, border `#d9d6f5`, UI border `#7d79b0` (3:1 or better) |
| Ink (body text and text under headings) | `#15132b` |
| Bands | `.ts-band-dark` = indigo with white text and white pill buttons (hero, page headers, header bar, features); `.ts-band-light` = cool white; `.ts-band-gold` = lavender `#d3d0ff` with ink text |
| Mode colours | unchanged: theatre ember, podcast amber, studio teal |
| Headings | Bricolage Grotesque 700 to 800 (free, SIL OFL), tight tracking; body and Devanagari stay Poppins |
| Navigation | white, uppercase, bold, 13 px with wide tracking on the indigo header; white "Book now" pill, white outline "Visit the room" |
| Shapes | `src/components/glass-shapes.tsx`: spheres, capsule, glass slab and a speckled ball in CSS gradients (no images); hero and smaller page-header arrangements |
| Hero | headline up to 104 px, one sentence per line, room picture in a rounded card on the right |

Known trade-offs: the room pictures are warm orange and red and sit on cool indigo (strong contrast, intended); the mode badges keep their own colours. Theme colour of the browser bar and the installed app is the indigo.

## v7.1 (2026-12-03): design-system audit and rebuild

Triggered by the owner: the v7 look did not fit, and the regrading of the room pictures to purple was rejected (originals restored; the recolour script is opt-in only, `RECOLOR=indigo`). This is what was measured, what was wrong, and what changed.

### Audit: measured on 14 pages at 1440 px

| Finding | Before | After |
|---|---|---|
| Colour: one hue only, and the room pictures (warm orange and red) clashed with the bright indigo bands | indigo on 55 surfaces, no neutral dark tier, no warm echo | new **night** tone (`#14123a`) as a stage for pictures, and a **spark** accent (`#ffb454`) that repeats the amber light in the rooms; indigo is now the brand colour, not the wallpaper |
| Token names lied: `gold` and `warm` meant indigo | 49 uses | renamed to `brand` and `accent` everywhere (CSS, Tailwind, components) |
| Type sprawl | 29 size/weight pairs; section titles 32, 40, 48, 52, 56 px; body 14 and 15 px; 11 px text | one fluid scale (display, title, heading, subheading, body 16, small 14, caption 12 minimum); every section title is one size (test) |
| Shape | six radii (6, 8, 12, 16, 32, 72) | four: 12 fields, 20 cards, 28 pictures, pill |
| Elevation | ad hoc glows and shadows | three levels; glow only for selected and focus |
| Pictures | three different frames (white ring, indigo ring, none) | one frame `.ts-media` (radius 28, elevation 2, hairline) |
| Rhythm | indigo, indigo, indigo, then lavender; titles centred in some sections and left in others | indigo hero, white, cool white, **night rows**, cool white, white, indigo statement, white, **night gallery**, indigo split, white, white, **night footer**; every section title left-aligned |
| Visual languages mixed | flat birthday illustration beside 3D shapes and AI photos in the Visit section | photograph in the Visit section; flat illustrations only for empty and error states |
| No living documentation, stale token file | tokens JSON 6.1.0 (orange) | `docs/v4/DESIGN-TOKENS.json` 7.1.0, and a live style guide at **Admin > Design system** |

### Rules (enforced by `e2e/design-system.spec.ts`)

1. One size for every section title; headings in Bricolage Grotesque; nothing under 12 px.
2. Cards 20 px, pictures 28 px; the footer and the room rows and the gallery are on the night band; the hero and header are indigo.
3. Warm room pictures stand on white, cool white or night, in the `.ts-media` frame. Never recolour a picture; light the real rooms in the brand instead.
4. Spark is decoration or text on night. Never text on white.
5. Never two sections with the same band side by side. Section titles are left-aligned; page titles are centred in the indigo banner.
6. Photographs for rooms, glossy shapes for banners, flat illustrations only for empty and error states.

### Known limits

The pictures are still AI concept images; real photos will let the room lighting carry the brand. Only the home page was re-rhythmed band by band; inner pages inherit the tokens, the type scale, the frame and the night footer.


## Phase 2 (4 Dec 2026): podyx family

Light, white-dominant canvas; one indigo accent used sparingly; night only in the footer and as the dark theme. New: indigo ramp 50 to 900, `--ts-focus-ring`, `--p-red-200` (errors on dark), `.ts-band-soft`, stat block, skeleton, toast, modal (`<dialog>`), device frame, photo frame (locked ratios), sticky mobile action bar, loading and disabled buttons, checkbox and radio rows. Every component and state is rendered at `/admin/design` in both themes. Before and after, with what broke: `docs/DESIGN_MIGRATION_AUDIT.md`.

## Podyx audit applied (4 Dec 2026)
Governing rules now live in `docs/DESIGN_GOVERNANCE.md`. Changes to this document's earlier statements: pictures use the **card radius, 20 px** (28 px is retired); radius set is 8 / 12 / 20 / pill; the primary-button hover and "selected" state use a **3 px ring**, not a 24 px glow; z-index scale is 0 / 10 / 20 / 40 / 50 / 60; motion is 150 / 250 / 400 ms; every section title is one size; card titles are `h3`.
