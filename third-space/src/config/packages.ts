import "server-only";
import { isLegalGateOpen, type Package } from "./site";
import { minimumPrice } from "@/lib/session";
import { rs } from "@/lib/money";

/**
 * Package catalogue. Server-only on purpose: client bundles must not carry
 * Theatre package names while the Legal Gate is closed. Client components get
 * the packages they may show as props.
 */
/**
 * Launch packages and prices (owner's "03 Proposed launch packages").
 * Starting price = the lowest a booking of that package can cost. Time is
 * decided automatically (title runtime / recording / shoot + 30 min setup);
 * a longer session costs rate × time. Order here = order in the price list.
 */
export const packages: Package[] = [
  {
    id: "theatre-classic",
    service: "theatre",
    mode: "watch",
    name: { en: "Premium Cinema", hi: "Premium Cinema" },
    summary: {
      en: "3-hour private cinema experience for 2 people, with popcorn and soft drinks included.",
      hi: "2 logon ke liye 3-ghante ka private cinema experience, popcorn aur soft drinks shaamil.",
    },
    pricing: { kind: "fixed", baseGuests: 2, extraGuestPrice: rs(499) },
    requiresTitle: true,
    price: rs(1999),
    durationMinutes: 180,
    capacity: 5,
    includes: [
      { en: "Private room for 2 people, 3 hours", hi: "2 logon ke liye private room, 3 ghante" },
      { en: "Popcorn and soft drinks included", hi: "Popcorn aur soft drinks shaamil" },
      { en: "Big screen, surround sound and recliner seating", hi: "Bada screen, surround sound aur recliner seating" },
      { en: "Extra person: +₹499 each", hi: "Extra person: +₹499 har ek" },
    ],
    requiresLegalGate: true,
    priceList: {
      label: { en: "Premium Cinema – 3 hours (2 people, +₹499/extra person)", hi: "Premium Cinema – 3 ghante (2 log, +₹499/extra person)" },
      includes: { en: "Popcorn and soft drinks included", hi: "Popcorn aur soft drinks shaamil" },
    },
  },
  {
    id: "theatre-premium",
    service: "theatre",
    mode: "watch",
    name: { en: "Signature Cinema", hi: "Signature Cinema" },
    summary: {
      en: "3-hour private cinema experience for 2 people, with unlimited food, popcorn and soft drinks.",
      hi: "2 logon ke liye 3-ghante ka private cinema experience, unlimited food, popcorn aur soft drinks ke saath.",
    },
    pricing: { kind: "fixed", baseGuests: 2, extraGuestPrice: rs(999) },
    requiresTitle: true,
    price: rs(3999),
    durationMinutes: 180,
    capacity: 4,
    includes: [
      { en: "Private room for 2 people, 3 hours", hi: "2 logon ke liye private room, 3 ghante" },
      { en: "Unlimited food, popcorn and soft drinks", hi: "Unlimited food, popcorn aur soft drinks" },
      { en: "Big screen, surround sound and recliner seating", hi: "Bada screen, surround sound aur recliner seating" },
      { en: "Extra person: +₹999 each", hi: "Extra person: +₹999 har ek" },
    ],
    requiresLegalGate: true,
    priceList: {
      label: { en: "Signature Cinema – 3 hours (2 people, +₹999/extra person)", hi: "Signature Cinema – 3 ghante (2 log, +₹999/extra person)" },
      includes: { en: "Unlimited food, popcorn and soft drinks", hi: "Unlimited food, popcorn aur soft drinks" },
    },
  },
  {
    id: "podcast",
    service: "podcast",
    mode: "create",
    name: { en: "Podcast Studio", hi: "Podcast Studio" },
    summary: {
      en: "Tell us how many episodes and how long each one is. We add 30 minutes setup and show the price.",
      hi: "Bataiye kitne episode aur har ek kitna lamba. Hum 30 minute setup jod kar price dikhate hain.",
    },
    pricing: { kind: "podcast", ratePerHour: rs(950), startingPrice: rs(1499) },
    price: 0,
    durationMinutes: 120,
    capacity: 4,
    includes: [
      { en: "Up to 4 people on mic", hi: "4 log tak mic par" },
      { en: "Multi-camera recording", hi: "Multi-camera recording" },
      { en: "Raw audio and video files delivered", hi: "Raw audio aur video files milengi" },
      { en: "A team member helps you start", hi: "Shuru karne me team member madad karega" },
    ],
    requiresLegalGate: false,
    priceList: {
      label: { en: "Podcast Studio / Content Creation – 2 hours", hi: "Podcast Studio / Content Creation – 2 ghante" },
      includes: { en: "Recording + agreed raw-file delivery", hi: "Recording + tay raw-file delivery" },
    },
  },
  {
    id: "creator-shoot",
    service: "creator",
    mode: "create",
    name: { en: "Content Creation", hi: "Content Creation" },
    summary: {
      en: "Tell us how many reels and longer videos you will shoot. We add 30 minutes setup and show the price.",
      hi: "Bataiye kitni reels aur lambi videos shoot karni hain. Hum 30 minute setup jod kar price dikhate hain.",
    },
    pricing: { kind: "creator", ratePerHour: rs(950), startingPrice: rs(1499) },
    price: 0,
    durationMinutes: 120,
    capacity: 4,
    includes: [
      { en: "Up to 4 people on set", hi: "Set par 4 log tak" },
      { en: "Lights and backdrops", hi: "Lights aur backdrops" },
      { en: "Raw files delivered", hi: "Raw files milengi" },
    ],
    requiresLegalGate: false,
  },
  {
    id: "celebration",
    service: "celebration",
    mode: "celebrate",
    name: { en: "Celebration Package", hi: "Celebration Package" },
    summary: {
      en: "Three hours, venue booking only — no minimum headcount, up to 12 people. Ideal for birthdays, anniversaries, surprise parties and private get-togethers. Decoration and refreshments are added as you choose or as quoted.",
      hi: "Teen ghante, sirf venue booking — koi minimum headcount nahi, 12 logon tak. Birthday, anniversary, surprise party aur private get-together ke liye ideal. Decoration aur refreshments aapki pasand ya quote ke hisaab se.",
    },
    pricing: { kind: "fixed" },
    price: rs(2999),
    durationMinutes: 180,
    capacity: 12,
    includes: [
      { en: "Private venue for 3 hours, no minimum headcount, up to 12 people", hi: "3 ghante private venue, koi minimum headcount nahi, 12 logon tak" },
      { en: "Pick a theme; add decoration, cake and more", hi: "Theme chuniye; decoration, cake aur bhi jodiye" },
    ],
    requiresLegalGate: false,
    priceList: {
      label: { en: "Celebration Package – 3 hours (up to 12 people, no minimum)", hi: "Celebration Package – 3 ghante (12 logon tak, koi minimum nahi)" },
      includes: { en: "Venue booking + decoration / refreshments as quoted", hi: "Venue booking + decoration / refreshments quote ke hisaab se" },
      plus: true,
    },
  },
  {
    id: "family",
    service: "theatre",
    mode: "watch",
    name: { en: "Family Package", hi: "Family Package" },
    summary: {
      en: "Three hours in the private room with unlimited food, popcorn and cold drinks.",
      hi: "Private room me teen ghante, unlimited khana, popcorn aur cold drink ke saath.",
    },
    pricing: { kind: "title", ratePerHour: rs(2333), startingPrice: rs(6999) },
    price: 0,
    durationMinutes: 180,
    capacity: 5,
    includes: [
      { en: "Private room for up to 5 people, 3 hours", hi: "5 logon tak ke liye private room, 3 ghante" },
      { en: "Unlimited food", hi: "Unlimited khana" },
      { en: "Unlimited popcorn and cold drinks", hi: "Unlimited popcorn aur cold drink" },
    ],
    requiresLegalGate: true,
    priceList: {
      label: { en: "Family Package – 3 hours (max 5 people)", hi: "Family Package – 3 ghante (max 5 log)" },
      includes: { en: "Private room + unlimited food + popcorn and cold drink", hi: "Private room + unlimited khana + popcorn aur cold drink" },
    },
  },
  {
    id: "small-celebration",
    service: "celebration",
    mode: "celebrate",
    name: { en: "Small Private Celebration", hi: "Small Private Celebration" },
    summary: {
      en: "Just the private room, by the hour, for two people. Bring your cake; decoration is optional.",
      hi: "Sirf private room, ghante ke hisaab se, do logon ke liye. Cake laaiye; decoration optional.",
    },
    pricing: { kind: "hourly", ratePerHour: rs(999), startingPrice: rs(999) },
    price: 0,
    durationMinutes: 60,
    capacity: 2,
    includes: [
      { en: "The private room only, for 2 people", hi: "Sirf private room, 2 logon ke liye" },
      { en: "Screen and food not included", hi: "Screen aur khana shaamil nahi" },
    ],
    requiresLegalGate: false,
    priceList: {
      label: { en: "Small Private Celebration – 1 hour (2 people)", hi: "Small Private Celebration – 1 ghanta (2 log)" },
      includes: { en: "Only space", hi: "Sirf space" },
    },
  },
  {
    id: "creator-plan",
    service: "podcast",
    mode: "create",
    name: { en: "Monthly Creator Plan", hi: "Monthly Creator Plan" },
    summary: {
      en: "8 fixed studio hours a month with agreed outputs. Book your first session now.",
      hi: "Mahine ke 8 fixed studio ghante, tay outputs ke saath. Pehla session abhi book karein.",
    },
    pricing: { kind: "fixed" },
    price: rs(4999),
    durationMinutes: 120,
    capacity: 4,
    prepaidHours: 8,
    prepaidValidityDays: 30,
    includes: [
      { en: "8 studio hours, valid 30 days", hi: "8 studio ghante, 30 din valid" },
      { en: "First 2-hour session booked today", hi: "Pehla 2 ghante ka session aaj book" },
      { en: "Agreed outputs after every session", hi: "Har session ke baad tay outputs" },
    ],
    requiresLegalGate: false,
    priceList: {
      label: { en: "Monthly Creator Plan", hi: "Monthly Creator Plan" },
      includes: { en: "Fixed monthly hours (8 hrs) and outputs", hi: "Fixed monthly ghante (8) aur outputs" },
    },
  },
  {
    id: "visit-tour",
    service: "visit",
    mode: "visit",
    name: { en: "Visit the room", hi: "Room dekhne aaiye" },
    summary: {
      en: "A free 10-minute walk-through of the studio and the room.",
      hi: "Studio aur room ka free 10 minute ka tour.",
    },
    pricing: { kind: "fixed" },
    price: 0,
    durationMinutes: 10,
    capacity: 4,
    includes: [{ en: "Free, no payment needed", hi: "Free, koi payment nahi" }],
    requiresLegalGate: false,
    excludeFromFromPrice: true,
  },
];

/**
 * ₹1 demo booking, so the owner can test the real UPI payment end to end.
 * It exists only while THIRD_SPACE_DEMO_PACKAGE=1 is set (owner asked for it on the live site too, 12 Dec 2026).
 * It is unlisted: no card, list, price or category shows it; only the direct link /book?package=demo-upi-test opens it.
 * It is added in code only (never written to the database), so deleting the variable removes it everywhere.
 * Price 169 paise + 18% GST (30 paise) = ₹1.99; the default 50% advance rounds to exactly ₹1.00.
 */
export const DEMO_PACKAGE_ID = "demo-upi-test";
export function demoPackageEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.THIRD_SPACE_DEMO_PACKAGE === "1";
}
export const demoPackage: Package = {
  id: DEMO_PACKAGE_ID,
  service: "podcast",
  mode: "create",
  name: { en: "Demo: ₹1 UPI test", hi: "Demo: ₹1 UPI test" },
  summary: {
    en: "Owner's test booking: pay ₹1 by UPI to check the whole payment flow. Not listed on the site.",
    hi: "Owner ki test booking: poora payment flow check karne ke liye ₹1 UPI se pay kijiye. Site par listed nahi hai.",
  },
  pricing: { kind: "fixed" },
  price: 169,
  durationMinutes: 30,
  capacity: 2,
  includes: [{ en: "Test only: pays ₹1 now (50% advance)", hi: "Sirf test: abhi ₹1 (50% advance)" }],
  requiresLegalGate: false,
  excludeFromFromPrice: true,
  unlisted: true,
};
/** Adds the demo package to a list when it is enabled, removes it otherwise (in place). */
export function syncDemoPackage(list: Package[], on = demoPackageEnabled()) {
  const i = list.findIndex((p) => p.id === DEMO_PACKAGE_ID);
  if (on && i < 0) list.push(demoPackage);
  if (!on && i >= 0) list.splice(i, 1);
}
syncDemoPackage(packages);

/** Packages a guest can actually book right now, given the Legal Gate. */
export function bookablePackages(gateOpen = isLegalGateOpen(), directLinkId?: string): Package[] {
  return packages.filter((p) => (gateOpen || !p.requiresLegalGate) && (!p.unlisted || p.id === directLinkId));
}

export function getPackage(id: string): Package | undefined {
  return packages.find((p) => p.id === id);
}

/** Lowest paid price a guest can book today; drives every "From ₹" label. */
export function fromPrice(gateOpen = isLegalGateOpen()): number {
  const prices = bookablePackages(gateOpen)
    .filter((p) => !p.excludeFromFromPrice)
    .map((p) => minimumPrice(p))
    .filter((n): n is number => n !== null && n > 0);
  return Math.min(...prices);
}
