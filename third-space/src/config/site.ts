/**
 * SINGLE SOURCE OF TRUTH for THIRD SPACE.
 *
 * Prices, hours, capacity, advance %, buffer, hold time and every policy text
 * are read from here (or from env for contact details). No component may
 * hard-code a price, an hour or a phone number: import from this file.
 *
 * Values marked `NEEDS OWNER` in docs/STAGE_REPORT.md are sensible defaults
 * the owner must confirm before launch.
 */
import { rs } from "@/lib/money";


export type Locale = "en" | "hi";
/** A string in English and Hinglish. */
export type L = { en: string; hi: string };

export type Mode = "watch" | "create" | "celebrate" | "visit";

/**
 * How a package's time and price are decided.
 * - fixed:   `price` for `durationMinutes` (Creator Plan, free visit, flat theatre packages).
 *            `baseGuests`/`extraGuestPrice`: `price` covers up to `baseGuests`; each guest beyond
 *            that adds `extraGuestPrice` (e.g. Premium/Signature Cinema, priced for 2, +₹ per extra person).
 * - title:   theatre; time = movie runtime + setup, price = rate × time
 * - podcast: time = episodes × episode length + setup, price = rate × time
 * - creator: time = reels and videos to shoot + setup, price = rate × time
 * - hourly:  guest picks whole hours, price = rate × hours (space only)
 */
export type Pricing =
  | { kind: "fixed"; baseGuests?: number; extraGuestPrice?: number }
  | { kind: "title"; ratePerHour: number; startingPrice: number }
  | { kind: "podcast"; ratePerHour: number; startingPrice: number }
  | { kind: "creator"; ratePerHour: number; startingPrice: number }
  | { kind: "hourly"; ratePerHour: number; startingPrice: number };

export type Package = {
  id: string;
  mode: Mode;
  name: L;
  summary: L;
  pricing: Pricing;
  /** Setup added to the work time (owner rule: 30 min). Defaults to sessionRules.setupMinutes. */
  setupMinutes?: number;
  /** Fixed packages: price in whole rupees before add-ons and tax. Others: 0 (computed). */
  price: number;
  /** Fixed packages: session length. Others: typical length, shown as a hint. */
  durationMinutes: number;
  capacity: number;
  includes: L[];
  /** Prepaid hour pack: booked as a pack, hours used later. */
  prepaidHours?: number;
  prepaidValidityDays?: number;
  /** True when this package plays films on screen; hidden while the Legal Gate is closed. */
  requiresLegalGate: boolean;
  /** Shows the film picker even for a "fixed" package (flat-price theatre packages that still show a movie). */
  requiresTitle?: boolean;
  /** Which service addendum applies; "visit" accepts only the master policy. */
  service: "theatre" | "podcast" | "creator" | "celebration" | "visit";
  /** Row in the public price list (owner's "Proposed launch packages"). Omit to leave the package out of the list. */
  priceList?: { label: L; includes: L; plus?: boolean };
  /** Zero-price tour etc. are excluded from the "From ₹" price. */
  excludeFromFromPrice?: boolean;
  /** Not listed anywhere on the public site; only its direct link (/book?package=<id>) opens it. */
  unlisted?: boolean;
};

export type AddOn = {
  id: string;
  modes: Mode[];
  name: L;
  price: number;
};

export type Theme = { id: string; name: L; description: L };

export type RefundTier = {
  /** Applies when the booking is cancelled at least this many hours before start. */
  minHoursBefore: number;
  refundPercentOfAdvance: number;
  label: L;
};

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export const site = {
  brand: "THIRD SPACE",
  tagline: "Your Voice. Your Space. Your Story.",
  city: "Dhanbad",
  region: "Jharkhand",
  country: "IN",
  /** Launch moment: 25 Nov 2026, 6 PM IST. */
  launchAt: "2026-11-25T18:00:00+05:30",
  timezone: "Asia/Kolkata",
  currency: "INR",
};

/** Public contact details. Env vars override these (e.g. for a test server). */
export const CONTACT_DEFAULTS = {
  phone: "+91 90316 27292",
  whatsapp: "+91 90316 27292",
  email: "sandeep@mythirdspace.co.in",
  addressLine: "Ground Floor, Om Sai Plaza, Police Line Road, Near HDFC Bank, CMPF Colony, Hirapur",
  // The venue's Google Maps listing (owner-supplied, tracking parameters removed) and its exact position.
  lat: 23.8041376,
  lng: 86.443391,
  // The owner's Axis Bank BharatQR standee (merchant LOVBITES HOSPITALITY GR, Dhanbad), supplied as a photo on 12 Dec 2026
  // and decoded; its CRC checksum matches, so this is the exact QR. UPI payments stay off until PAYMENTS_MODE=upi is set.
  upiId: "MAB.037136050340007@AXISBANK",
  upiName: "LovBites Hospitality Group",
  upiQr:
    "000201010211021646049010868231440415512260008682313061661000200868231540826UTIB000503492602002174342026460010A0000005240128MAB.037136050340007@AXISBANK27530010A00000052401350063241113089668612026112011130828528140010A0000005245204581253033565502015802IN5923LOVBITES HOSPITALITY GR6007DHANBAD610682600162550518006324111308966861061720261120111308285070831963913630494E7",
  mapUrl: "https://www.google.com/maps/place/Third+Space/@23.8041376,86.443391,17z/data=!3m1!4b1!4m6!3m5!1s0x39f6bd79111e960f:0xb74520f998f4950!8m2!3d23.8041376!4d86.443391!16s%2Fg%2F11_0g78j5m",
};

export const contact = {
  get phone() {
    return env("THIRD_SPACE_PHONE") || CONTACT_DEFAULTS.phone;
  },
  get whatsapp() {
    return env("THIRD_SPACE_WHATSAPP") || env("THIRD_SPACE_PHONE") || CONTACT_DEFAULTS.whatsapp;
  },
  get email() {
    return env("THIRD_SPACE_EMAIL") || CONTACT_DEFAULTS.email;
  },
  get addressLine() {
    return env("THIRD_SPACE_ADDRESS_LINE") || CONTACT_DEFAULTS.addressLine;
  },
  get mapUrl() {
    return env("THIRD_SPACE_MAP_URL") || CONTACT_DEFAULTS.mapUrl;
  },
  /** UPI ID that receives advance payments in UPI mode (PAYMENTS_MODE=upi). */
  get upiId() {
    return (env("THIRD_SPACE_UPI_ID") || CONTACT_DEFAULTS.upiId).trim();
  },
  /** Name shown in the guest's UPI app. */
  get upiName() {
    return env("THIRD_SPACE_UPI_NAME") || CONTACT_DEFAULTS.upiName;
  },
  /** The printed BharatQR payload. Shown as-is only if it is valid and carries the same UPI ID as upiId. */
  get upiQr() {
    return (env("THIRD_SPACE_UPI_QR") || CONTACT_DEFAULTS.upiQr).trim();
  },
  get lat() {
    return CONTACT_DEFAULTS.lat;
  },
  get lng() {
    return CONTACT_DEFAULTS.lng;
  },
  /** Map shown on the page, pinned to the exact position (more exact than a search by address). */
  get mapEmbed() {
    return `https://maps.google.com/maps?q=${CONTACT_DEFAULTS.lat},${CONTACT_DEFAULTS.lng}&z=17&output=embed`;
  },
  /** Opens turn-by-turn directions to the venue in Google Maps. */
  get directionsUrl() {
    return `https://www.google.com/maps/dir/?api=1&destination=${CONTACT_DEFAULTS.lat},${CONTACT_DEFAULTS.lng}`;
  },
  /** Full address as shown everywhere (header, footer, contact, JSON-LD). */
  get fullAddress() {
    return [this.addressLine, `${site.city}, ${site.region}`].filter(Boolean).join(", ");
  },
};

export function siteUrl(): string {
  return (env("SITE_URL") || "http://localhost:3000").replace(/\/$/, "");
}

/** Legal Gate: until the film licence is in place, Theatre stays closed. */
export function isLegalGateOpen(): boolean {
  return env("THIRD_SPACE_LEGAL_GATE").toLowerCase() === "open";
}

export const hours = {
  /** 24h clock, IST. Every day of the week. */
  open: "10:00",
  close: "22:00",
  /** Slots start on this grid. */
  slotStepMinutes: 30,
  /** Cleaning/reset gap kept free after every booking. */
  bufferMinutes: 30,
  label: { en: "Open daily, 10 AM to 10 PM", hi: "Roz khula, subah 10 se raat 10 baje tak" } as L,
};

/** Rules the session resolver (src/lib/session.ts) uses to decide time automatically. */
export const sessionRules = {
  /** Owner's rule: booking time = the work itself + 30 minutes setup. No rounding. */
  setupMinutes: 30,
  /** Lowest price of any paid booking — Small Private Celebration, ₹999/hr (19 Dec 2026 price update). Applied to the base price before add-ons and GST. */
  minimumCharge: rs(999),
  maxSessionMinutes: 480,
  podcast: { episodeLengths: [15, 30, 45, 60, 90], maxEpisodes: 4 },
  creator: { reelMinutes: 15, longVideoMinutes: 30, maxReels: 10, maxLongVideos: 4 },
  space: { minHours: 1, maxHours: 6 },
};

export const booking = {
  /** Advance paid online, as % of the itemised total. Balance is paid at the venue. */
  advancePercent: 50,
  /** How long a selected slot is held for the guest during checkout. */
  holdMinutes: 15,
  /** UPI mode: minutes the guest has to pay and enter the transaction ID. */
  upiPayMinutes: 20,
  /** UPI mode: hours the slot stays held after the guest says they paid, while staff check the money arrived. */
  upiVerifyHours: 12,
  /**
   * UPI mode anti-abuse: most bookings per phone number, and per network address, that may wait for staff to check the money at one time.
   * A guest who says "I paid" holds a slot for upiVerifyHours; this stops one person parking many slots with made-up transaction IDs.
   * Override with THIRD_SPACE_UPI_MAX_UNVERIFIED (per phone, 1 to 10) and THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP (per hashed IP, 1 to 50).
   * Many phones on one mobile carrier can share an IP address, so the per-IP default is 3 (owner decision, 4 Dec 2026), not 1; the per-phone default stays 1.
   * This limit is about parked slots, not server load: request volume is limited separately by rateLimit() on the checkout, OTP and proof routes.
   */
  get upiMaxUnverified(): number {
    const n = Number(env("THIRD_SPACE_UPI_MAX_UNVERIFIED"));
    return Number.isInteger(n) && n >= 1 && n <= 10 ? n : 1;
  },
  get upiMaxUnverifiedPerIp(): number {
    const n = Number(env("THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP"));
    return Number.isInteger(n) && n >= 1 && n <= 50 ? n : 3;
  },
  /** Days within which staff send a refund by hand (UPI refunds are manual). Owner confirmed 3 days on 4 Dec 2026. */
  manualRefundDays: 3,
  /** GST rate applied on base + add-ons. */
  taxPercent: 18,
  taxLabel: { en: "GST", hi: "GST" } as L,
  /** How many days ahead a guest can book. */
  bookingWindowDays: 60,
  /**
   * Self-service rescheduling by the guest (My Booking / account). ASSUMPTION
   * pending owner confirmation: allowed once, at least 24 h before the start,
   * to a free slot of the same package and length. Editable in Admin → Settings.
   */
  selfReschedule: true,
  rescheduleMinHours: 24,
  rescheduleMaxTimes: 1,
};

export const themes: Theme[] = [
  {
    id: "birthday",
    name: { en: "Birthday", hi: "Birthday" },
    description: { en: "Balloons, name banner and warm lights.", hi: "Balloons, naam ka banner aur warm lights." },
  },
  {
    id: "anniversary",
    name: { en: "Anniversary", hi: "Anniversary" },
    description: { en: "Candles, roses and a soft red glow.", hi: "Candles, gulab aur halki laal roshni." },
  },
  {
    id: "proposal",
    name: { en: "Proposal", hi: "Proposal" },
    description: { en: "Fairy lights and a 'Will you?' backdrop.", hi: "Fairy lights aur 'Will you?' backdrop." },
  },
];

export const addOns: AddOn[] = [
  { id: "decor", modes: ["watch", "celebrate"], name: { en: "Theme decor setup", hi: "Theme decor setup" }, price: rs(699) },
  { id: "cake", modes: ["watch", "celebrate"], name: { en: "Cake (500 g)", hi: "Cake (500 g)" }, price: rs(599) },
  { id: "fog-entry", modes: ["celebrate"], name: { en: "Fog entry", hi: "Fog entry" }, price: rs(499) },
  { id: "photos", modes: ["watch", "celebrate"], name: { en: "20-minute photo shoot", hi: "20 minute photo shoot" }, price: rs(799) },
  { id: "extra-camera", modes: ["create"], name: { en: "Extra camera angle", hi: "Extra camera angle" }, price: rs(499) },
  { id: "basic-edit", modes: ["create"], name: { en: "Basic edit of the full episode", hi: "Poore episode ka basic edit" }, price: rs(1499) },
  { id: "reels", modes: ["create"], name: { en: "3 short reels cut from your session", hi: "Aapke session se 3 short reels" }, price: rs(999) },
];

export const refundTiers: RefundTier[] = [
  {
    minHoursBefore: 72,
    refundPercentOfAdvance: 90,
    label: { en: "3 days or more before your slot", hi: "Slot se 3 din ya usse pehle" },
  },
  {
    minHoursBefore: 24,
    refundPercentOfAdvance: 50,
    label: { en: "Between 24 hours and 3 days before", hi: "24 ghante se 3 din pehle tak" },
  },
  {
    minHoursBefore: 0,
    refundPercentOfAdvance: 0,
    label: { en: "Less than 24 hours before, or no-show", hi: "24 ghante se kam pehle, ya na aane par" },
  },
];

/** Venue rules, shown before the pay button and on the Policies page. */
export const venueRules: L[] = [
  {
    en: "18+ only. Every guest and participant must be 18 or older; no minors, even with a parent.",
    hi: "Sirf 18+. Har guest aur participant 18 ya usse bada ho; minors nahi, parent ke saath bhi nahi.",
  },
  {
    en: "Every guest shows a government photo ID at entry. Staff record only \"18+ verified\", not your ID number.",
    hi: "Entry par har guest government photo ID dikhayega. Staff sirf \"18+ verified\" note karta hai, ID number nahi.",
  },
  {
    en: "No smoking, vaping, hookah, tobacco, alcohol or drugs anywhere at the venue.",
    hi: "Venue par kahin bhi smoking, vaping, hookah, tobacco, alcohol ya drugs nahi.",
  },
  {
    en: "Outside food and drinks are not allowed. A celebration cake is fine.",
    hi: "Bahar ka khana aur drinks allowed nahi hain. Celebration cake la sakte hain.",
  },
  {
    en: "If a power cut stops your session, the lost time is added at the end or you can move the slot.",
    hi: "Power cut se session ruka to jitna time gaya, utna end me jod denge, ya slot badal sakte hain.",
  },
  {
    en: "Please arrive 10 minutes early. Late arrival is not added to your time.",
    hi: "10 minute pehle aaiye. Late aane ka time alag se nahi juda jata.",
  },
];

/** Legal Gate content rule shown on the Watch page once the gate is open. */
export const contentRule: L = {
  en: "We play only content that we are licensed to show. Pirated content, personal downloads and pen drives are not allowed.",
  hi: "Hum sirf wahi content chalate hain jiska licence hamare paas hai. Pirated content, personal download aur pen drive allowed nahi.",
};

export const recordingConsent = {
  points: [
    {
      en: "Your recordings belong to you. We do not publish them anywhere.",
      hi: "Aapki recording aapki hai. Hum use kahin publish nahi karte.",
    },
    {
      en: "Everyone on mic agrees to be recorded before the session starts.",
      hi: "Session shuru hone se pehle mic par baithe sab log recording ke liye haan bolte hain.",
    },
    {
      en: "We share a clip on 'Stories of Dhanbad' only if you sign a separate written consent.",
      hi: "'Stories of Dhanbad' par clip tabhi daalte hain jab aap alag se likhit consent dein.",
    },
  ] as L[],
  delivery: {
    en: "Raw files reach you as a private download link within 24 hours of your session. The link stays open for 7 days, after which we delete our copy.",
    hi: "Session ke 24 ghante ke andar raw files private download link se milengi. Link 7 din khula rahega, uske baad hum apni copy delete kar dete hain.",
  } as L,
};

export const privacyPoints: L[] = [
  {
    en: "At entry, staff look at your photo ID and record only \"18+ verified\". We do not copy or keep your ID number or image.",
    hi: "Entry par staff photo ID dekhta hai aur sirf \"18+ verified\" note karta hai. Hum ID number ya photo copy nahi karte, na rakhte hain.",
  },
  {
    en: "If CCTV is used for security, it is shown by signage, access is limited and footage is kept for a set period. No cameras in washrooms.",
    hi: "Security ke liye CCTV ho to signage se bataya jata hai, access seemit hai aur footage tay samay tak rakhi jati hai. Washroom me koi camera nahi.",
  },
  {
    en: "We ask only for your name, phone and email, to confirm and manage your booking.",
    hi: "Booking confirm aur manage karne ke liye hum sirf naam, phone aur email lete hain.",
  },
  {
    en: "Payments are handled by the payment provider. We never see or store your card or UPI PIN.",
    hi: "Payment provider payment sambhalta hai. Hum aapka card ya UPI PIN na dekhte hain, na rakhte hain.",
  },
  {
    en: "Website analytics never include your name, phone or email.",
    hi: "Website analytics me aapka naam, phone ya email kabhi nahi jata.",
  },
  {
    en: "Ask us anytime to delete your data, and we will do it within 7 days.",
    hi: "Kabhi bhi data delete karne ko kahein, hum 7 din me kar denge.",
  },
];

export const termsPoints: L[] = [
  {
    en: "A booking is confirmed only after the advance is paid and you receive a booking ID.",
    hi: "Booking tabhi confirm hai jab advance pay ho aur aapko booking ID mile.",
  },
  {
    en: "The balance is paid at the venue before the session starts.",
    hi: "Baaki amount session shuru hone se pehle venue par pay hota hai.",
  },
  {
    en: "Damage to equipment or the room is charged at repair cost.",
    hi: "Equipment ya room ka nuksaan repair cost par charge hoga.",
  },
  {
    en: "Moving a slot is free once, up to 24 hours before the start, subject to availability.",
    hi: "Slot ek baar free me badal sakte hain, start se 24 ghante pehle tak, availability ke hisaab se.",
  },
];

export const enquiryPurposes = [
  { id: "theatre", label: { en: "Theatre", hi: "Theatre" } as L, gated: true },
  { id: "podcast", label: { en: "Podcast", hi: "Podcast" } as L, gated: false },
  { id: "creator", label: { en: "Creator Studio shoot", hi: "Creator Studio shoot" } as L, gated: false },
  { id: "celebration", label: { en: "Birthday / Anniversary", hi: "Birthday / Anniversary" } as L, gated: false },
  { id: "corporate", label: { en: "Corporate", hi: "Corporate" } as L, gated: false },
  { id: "creator-plan", label: { en: "Creator Plan", hi: "Creator Plan" } as L, gated: false },
  { id: "custom-decor", label: { en: "Custom decor quote", hi: "Custom decor quote" } as L, gated: false },
  { id: "other", label: { en: "Other", hi: "Other" } as L, gated: false },
];

export function addOnsFor(mode: Mode): AddOn[] {
  return addOns.filter((a) => a.modes.includes(mode));
}

/** The earliest calendar date (IST, YYYY-MM-DD) a slot can be booked. */
export function firstBookableDate(): string {
  return site.launchAt.slice(0, 10);
}
