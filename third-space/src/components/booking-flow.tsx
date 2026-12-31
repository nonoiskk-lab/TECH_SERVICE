"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { contact, hours as hoursCfg, sessionRules, booking as bookingCfg, refundTiers, type Locale, type Mode, type Package, type Theme } from "@/config/site";
import { tl, type Dict } from "@/i18n";
import { buildQuote, formatINR } from "@/lib/pricing";
import { defaultInput, durationText, priceLabel, resolveSession, type SessionInput, type TitleInfo } from "@/lib/session";
import { getFirstTouch, track } from "@/lib/analytics";
import type { ClientCatalog } from "@/server/catalog";
import type { CouponRule } from "@/lib/pricing";
import { BookingCalendar } from "./booking-calendar";
import { POLICY_DOCS } from "@/config/policies";
import { TermsConsent } from "./terms-consent";

type Slot = { start: string; end: string; status: "available" | "held" | "booked" | "blocked" | "past" };
/** How often an open booking page re-reads the slots, so a slot someone else just took turns red without a reload. */
const LIVE_REFRESH_MS = 12_000;

/** POST JSON; when the server says it is busy (503, a rush), wait a moment and try once more. */
async function postJson(url: string, body: unknown): Promise<Response> {
  const send = () => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const r = await send();
  if (r.status !== 503) return r;
  await new Promise((ok) => setTimeout(ok, 700 + Math.random() * 600));
  return send();
}
type Hold = { id: string; packageId?: string; start: string; end: string; expiresAt: string; durationMinutes?: number };

export type BookingFlowProps = {
  t: Dict;
  locale: Locale;
  /** Mode of this flow; decides which add-ons and consent apply. */
  mode: Mode | "any";
  packages: Package[];
  initialPackageId?: string;
  themes?: Theme[];
  /** Licensed titles for theatre packages (empty while the Legal Gate is closed). */
  titles?: TitleInfo[];
  minDate: string;
  maxDate: string;
  defaultDate: string;
  otpMode: "sms" | "mock" | "off";
  /** 0 when the site takes no online payment (whole amount paid at the venue). */
  advancePercent: number;
  /** True only when real Razorpay keys are set: shows the secure-payment note. */
  gateway?: boolean;
  /** UPI mode: the advance is paid to the venue's UPI ID and confirmed by staff. */
  upi?: boolean;
  /** Add-ons, tax, hold time and refund tiers from the admin-edited catalogue. */
  catalog: ClientCatalog;
  /** Details of the signed-in customer, used to prefill the form. */
  prefill?: { name: string; phone: string; email: string };
};

type Category = "theatre" | "podcast" | "celebration" | "creator" | "visit";
function categoryOf(p: Package): Category {
  if (p.mode === "visit") return "visit";
  if (p.service === "theatre") return "theatre";
  if (p.mode === "celebrate") return "celebration";
  if (p.prepaidHours) return "creator";
  return "podcast";
}

function timeLabel(iso: string) {
  const hh = Number(iso.slice(11, 13));
  const mm = iso.slice(14, 16);
  return `${((hh + 11) % 12) + 1}:${mm} ${hh < 12 ? "AM" : "PM"}`;
}

function dateLabel(date: string, locale: Locale) {
  return new Date(`${date}T12:00:00+05:30`).toLocaleDateString(locale === "hi" ? "en-IN" : "en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

/** Share of the total paid online for the chosen plan: the advance, everything, or nothing (cash at the venue, UPI mode only). */
function payPct(advancePercent: number, plan: "advance" | "full" | "venue") {
  if (advancePercent <= 0 || plan === "venue") return 0;
  return plan === "full" ? 100 : advancePercent;
}

function StepTitle({ n, title, done }: { n: number; title: string; done?: boolean }) {
  return (
    <h3 className="t-h3 flex items-center gap-3">
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${done ? "bg-accent text-accent-ink" : "border border-line text-muted"}`}
        aria-hidden="true"
      >
        {n}
      </span>
      {title}
    </h3>
  );
}

export function BookingFlow(props: BookingFlowProps) {
  const { t, locale, themes, minDate, maxDate, otpMode, advancePercent, catalog } = props;
  // Price exactly like the server: apply the admin-set minimum charge to the shared session rules.
  // eslint-disable-next-line react-hooks/immutability -- module-level config mirror, idempotent
  sessionRules.minimumCharge = catalog.minimumCharge;
  const categories = useMemo(() => [...new Set(props.packages.map(categoryOf))].filter((c) => c !== "visit"), [props.packages]);
  const initialCategory = props.packages.find((p) => p.id === props.initialPackageId) ?? props.packages[0];
  const [category, setCategory] = useState<Category | null>(initialCategory ? categoryOf(initialCategory) : null);
  const packages = useMemo(
    () => (props.mode === "any" && category ? props.packages.filter((p) => categoryOf(p) === category) : props.packages),
    [props.packages, props.mode, category],
  );
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<CouponRule | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [specialRequests, setSpecialRequests] = useState("");
  const [payPlan, setPayPlan] = useState<"advance" | "full" | "venue">("advance");
  const otpIsMock = otpMode === "mock";
  const otpRequired = otpMode !== "off";
  const router = useRouter();
  const [packageId, setPackageId] = useState(props.initialPackageId ?? packages[0]?.id ?? "");
  const pkg = packages.find((p) => p.id === packageId);
  const flowMode: Mode = props.mode === "any" ? (pkg?.mode ?? "create") : props.mode;
  const [themeId, setThemeId] = useState(themes?.[0]?.id ?? "");
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [date, setDate] = useState(props.defaultDate);
  const [slotData, setSlotData] = useState<{ base: string; slots: Slot[]; failed?: boolean } | null>(null);
  /** Set just before a reload that must skip the server's 2-second read cache (after "slot taken"). */
  const freshRef = useRef(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [hold, setHold] = useState<Hold | null>(null);
  /** Wall clock, updated by a 1-second interval (0 until the first tick). */
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(props.prefill?.name ?? "");
  const [phone, setPhone] = useState(props.prefill?.phone ?? "");
  const [email, setEmail] = useState(props.prefill?.email ?? "");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpOk, setOtpOk] = useState(false);
  const [otpMsg, setOtpMsg] = useState<string | null>(null);
  /** One box accepts the declaration, venue rules, cancellation policy and (studio services) recording consent. */
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [guestCount, setGuestCount] = useState(1);
  const [paying, setPaying] = useState(false);
  const holdRef = useRef<Hold | null>(null);
  useEffect(() => {
    holdRef.current = hold;
  }, [hold]);

  const availableAddOns = useMemo(() => catalog.addOns.filter((a) => a.modes.includes(flowMode)), [catalog.addOns, flowMode]);
  const titles = useMemo(() => props.titles ?? [], [props.titles]);
  const [inputs, setInputs] = useState<Record<string, SessionInput>>({});
  const inputFor = useCallback(
    (id: string): SessionInput => {
      const p = packages.find((x) => x.id === id);
      if (!p) return {};
      return inputs[id] ?? (p.pricing.kind === "title" || p.requiresTitle ? { titleId: titles[0]?.id } : defaultInput(p));
    },
    [inputs, packages, titles],
  );
  const sessionInput = inputFor(packageId);
  const resolved = useMemo(() => (pkg ? resolveSession(pkg, sessionInput, titles, Math.min(guestCount, pkg.capacity)) : null), [pkg, sessionInput, titles, guestCount]);
  // A fixed package's calendar and price never depend on titleId, so a missing title still shows its real
  // date/slot picker and price (resolved.preview) instead of hiding them; pay() stays blocked by titleReady below.
  const session = resolved ? (resolved.ok ? resolved.session : (resolved.preview ?? null)) : null;
  const duration = session?.durationMinutes ?? 0;
  const quote = useMemo(() => (pkg ? buildQuote(pkg, addOnIds, flowMode, session, payPct(advancePercent, payPlan), { addOns: catalog.addOns, taxPercent: catalog.taxPercent, coupon }) : null),
    [pkg, addOnIds, flowMode, session, advancePercent, payPlan, catalog.addOns, catalog.taxPercent, coupon],
  );
  const needsRecordingConsent = pkg?.service === "podcast" || pkg?.service === "creator";
  const addendum = pkg && pkg.service !== "visit" && pkg.service !== "celebration" ? POLICY_DOCS[pkg.service] : null;
  const capacity = pkg?.capacity ?? 1;
  const isFree = (quote?.total ?? 0) === 0;
  const titleReady = !pkg?.requiresTitle || titles.some((ti) => ti.id === sessionInput.titleId);

  const releaseHold = useCallback(async (h: Hold | null) => {
    if (!h) return;
    setHold(null);
    try {
      await fetch(`/api/holds/${h.id}`, { method: "DELETE", keepalive: true });
    } catch {}
  }, []);

  // The list on screen is kept while it refreshes (live refresh must not flash "Loading"); it is dropped only
  // when the package, date or session length changes.
  const slotBase = `${packageId}|${date}|${duration}`;
  const slots = slotData?.base === slotBase ? slotData.slots : null;
  const slotsLoading = slots === null;
  const slotsFailed = slotData?.base === slotBase && !!slotData.failed;
  const loadSlots = useCallback((fresh = false) => {
    if (fresh) freshRef.current = true;
    setRefreshTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!packageId || !date || !duration) return;
    let cancelled = false;
    const fresh = freshRef.current ? "&fresh=1" : "";
    freshRef.current = false;
    fetch(`/api/availability?date=${date}&packageId=${encodeURIComponent(packageId)}&duration=${duration}${fresh}`, { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`availability ${r.status}`);
        return r.json() as Promise<{ slots?: Slot[] }>;
      })
      .then((j) => !cancelled && setSlotData({ base: slotBase, slots: j.slots ?? [] }))
      // A failed load is not "no slots": say so and offer a retry, so the guest is not told the day is full.
      // A failed background refresh keeps the list already on screen.
      .catch(() => !cancelled && setSlotData((prev) => (prev?.base === slotBase && !prev.failed && refreshTick > 0 ? prev : { base: slotBase, slots: [], failed: true })));
    return () => {
      cancelled = true;
    };
  }, [packageId, date, duration, slotBase, refreshTick]);

  // Live slots: re-read every few seconds while the page is on screen, and at once when the guest comes back to the
  // tab. Paused in a hidden tab, so phones in a pocket do not keep asking.
  useEffect(() => {
    if (!packageId || !date || !duration) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setRefreshTick((n) => n + 1);
    }, LIVE_REFRESH_MS);
    const onShow = () => document.visibilityState === "visible" && setRefreshTick((n) => n + 1);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [packageId, date, duration]);

  useEffect(() => {
    if (pkg) track("view_package", { packageId: pkg.id, mode: flowMode });
  }, [pkg, flowMode]);

  // Hold expiry. Reads the wall clock every second so it stays correct if the tab sleeps. It sets no state while
  // the hold is live: the visible countdown is its own small component, so the whole flow does not re-render
  // every second (that made scrolling this page stutter on phones).
  useEffect(() => {
    const tick = () => {
      const n = Date.now();
      const h = holdRef.current;
      if (h && Date.parse(h.expiresAt) <= n) {
        holdRef.current = null;
        track("hold_expired", { packageId: h.packageId ?? "" });
        setError(t.book.holdExpired);
        releaseHold(h).then(() => loadSlots(true));
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [releaseHold, loadSlots, t.book.holdExpired]);


  // Release the hold if the guest leaves the page.
  useEffect(() => {
    const onHide = () => {
      const h = holdRef.current;
      if (h) navigator.sendBeacon?.(`/api/holds/${h.id}/release`);
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  async function pickPackage(id: string) {
    if (id === packageId) return;
    await releaseHold(hold);
    setPackageId(id);
    setAddOnIds([]);
  }

  async function changeInput(patch: SessionInput) {
    if (!pkg) return;
    const next = { ...sessionInput, ...patch };
    const r = resolveSession(pkg, next, titles, Math.min(guestCount, pkg.capacity));
    if (hold && (!r.ok || r.session.durationMinutes !== hold.durationMinutes)) await releaseHold(hold);
    setInputs((m) => ({ ...m, [pkg.id]: next }));
  }

  async function pickDate(d: string) {
    await releaseHold(hold);
    setDate(d);
  }

  async function pickSlot(s: Slot) {
    setError(null);
    track("select_slot", { packageId, start: s.start });
    const previous = hold;
    if (previous) await releaseHold(previous);
    const r = await postJson("/api/holds", { packageId, start: s.start, durationMinutes: duration });
    if (r.status === 409) {
      setError(t.book.slotTaken);
      loadSlots(true);
      return;
    }
    if (!r.ok) {
      setError(r.status === 503 ? t.book.busy : t.book.errorGeneric);
      return;
    }
    const h = (await r.json()) as Hold;
    holdRef.current = h;
    setHold(h);
    track("hold_started", { packageId, minutes: catalog.holdMinutes });
  }

  async function sendOtp() {
    setOtpMsg(null);
    const r = await fetch("/api/otp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "send", phone }),
    });
    if (r.ok) {
      setOtpSent(true);
      setOtpMsg(t.book.otpSent);
    } else setOtpMsg(t.book.errorGeneric);
  }

  async function verifyOtp() {
    const r = await fetch("/api/otp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "verify", phone, code: otp }),
    });
    const ok = r.ok && ((await r.json()) as { ok: boolean }).ok;
    setOtpOk(ok);
    setOtpMsg(ok ? t.book.otpVerified : t.book.otpWrong);
  }

  const detailsOk = name.trim().length >= 2 && /^[6-9]\d{9}$/.test(phone.replace(/\D/g, "").slice(-10)) && /.+@.+\..+/.test(email) && (otpOk || !otpRequired);
  const consentOk = agreeTerms;
  const canPay = !!hold && titleReady && detailsOk && consentOk && !paying;
  // What still blocks the confirm button, in page order. Tapping the button (or an item) jumps to the first one.
  const missing = [
    !titleReady && { key: "movie" as const, label: t.book.missingMovie },
    !hold && { key: "slot" as const, label: t.book.missingSlot },
    !detailsOk && { key: "details" as const, label: t.book.missingDetails },
    !consentOk && { key: "terms" as const, label: t.book.missingTerms },
  ].filter((m): m is { key: "slot" | "details" | "terms" | "movie"; label: string } => !!m);
  function goTo(key: "slot" | "details" | "terms" | "movie") {
    if (key === "terms") {
      const box = document.querySelector<HTMLInputElement>('[data-testid="consent-terms"]');
      box?.scrollIntoView({ behavior: "smooth", block: "center" });
      box?.focus({ preventScroll: true });
      return;
    }
    if (key === "movie") {
      document.querySelector('[data-testid="session-step"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    document.getElementById(key === "slot" ? "step-slot" : "step-details")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function applyCoupon() {
    if (!pkg) return;
    const r = await fetch("/api/coupons", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: couponInput.trim().toUpperCase(), packageId: pkg.id }),
    }).catch(() => null);
    if (r?.ok) {
      const j = (await r.json()) as { rule: CouponRule };
      setCoupon(j.rule);
      setCouponMsg(t.book.couponApplied.replace("{code}", j.rule.code));
    } else {
      setCoupon(null);
      setCouponMsg(t.book.couponInvalid);
    }
  }

  async function pay() {
    if (!hold || !pkg) return;
    setPaying(true);
    setError(null);
    track("consent_signed", { packageId: pkg.id, recording: needsRecordingConsent });
    if (!isFree) track("payment_started", { packageId: pkg.id, amount: quote?.advance ?? 0 });
    try {
      const r = await postJson("/api/checkout", {
          holdId: hold.id,
          packageId: pkg.id,
          mode: flowMode,
          addOnIds,
          themeId: flowMode === "celebrate" ? themeId : undefined,
          session: sessionInput,
          guest: { name, phone, email },
          guestCount: Math.min(guestCount, capacity),
          locale,
          couponCode: coupon?.code,
          specialRequests,
          payPlan,
          consent: {
            declaration: agreeTerms,
            venue: agreeTerms,
            recording: needsRecordingConsent ? agreeTerms : undefined,
            // Optional consents are never bundled with the terms; the booking form does not ask for them.
            promotional: false,
            marketing: false,
          },
          utm: getFirstTouch(),
        });
      if (r.status === 410) {
        setHold(null);
        setError(t.book.holdExpired);
        loadSlots(true);
        return;
      }
      if (r.status === 409 && ((await r.clone().json().catch(() => ({}))) as { error?: string }).error === "UPI_PENDING_LIMIT") {
        setHold(null);
        setError(t.book.upiPendingLimit.replace("{phone}", contact.phone));
        loadSlots(true);
        return;
      }
      if (r.status === 503) {
        setError(t.book.busy);
        return;
      }
      if (!r.ok) throw new Error();
      let j = (await r.json()) as { bookingId?: string; token?: string; orderId?: string; amount?: number; provider?: string; keyId?: string };
      if (j.provider === "upi" && j.bookingId) {
        // UPI mode: the confirmation page shows the QR code and UPI ID, and takes the transaction ID once the guest has paid.
        setHold(null);
        router.push(`/book/confirmation/${j.bookingId}?t=${j.token ?? ""}`);
        return;
      }
      if (j.orderId) {
        // Payment hand-off. The mock gateway confirms immediately; Razorpay
        // opens its checkout and we confirm with its signed response.
        let proof: { paymentId?: string; signature?: string } = {};
        if (j.provider === "razorpay" && j.keyId) {
          const res = await openRazorpay({ keyId: j.keyId, orderId: j.orderId, amount: j.amount ?? 0, name, email, phone });
          if (!res) {
            setError(t.book.paymentCancelled);
            return;
          }
          proof = res;
        }
        const c = await fetch("/api/checkout/confirm", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ orderId: j.orderId, ...proof }),
        });
        if (c.status === 410) {
          setHold(null);
          setError(t.book.holdExpired);
          loadSlots(true);
          return;
        }
        if (!c.ok) throw new Error();
        j = (await c.json()) as { bookingId?: string; token?: string };
      }
      if (!j.bookingId) throw new Error();
      if (!isFree) track("payment_success", { packageId: pkg.id });
      setHold(null);
      router.push(`/book/confirmation/${j.bookingId}?t=${j.token ?? ""}`);
    } catch {
      setError(t.book.errorGeneric);
    } finally {
      setPaying(false);
    }
  }

  const showAddOns = availableAddOns.length > 0 && !isFree;
  const stepOffset = showAddOns ? 0 : -1;
  const visibleSlots = (slots ?? []).filter((s) => s.status !== "past");

  return (
    <div className={`grid gap-6 lg:grid-cols-[1fr_360px] ${hold ? "pb-24 lg:pb-0" : ""}`} data-testid="booking-flow">
      <div className="min-w-0 space-y-6">
        {hold && (
          <div
            className="ts-card ts-glow sticky top-[4.5rem] z-20 flex items-center justify-between gap-3 px-4 py-3"
            role="status"
            data-testid="hold-banner"
          >
            <span className="text-sm">
              {t.book.holdLabel}:{" "}
              <strong data-testid="hold-time">
                {dateLabel(hold.start.slice(0, 10), locale)}, {timeLabel(hold.start)} – {timeLabel(hold.end)}
              </strong>
            </span>
            <HoldCountdown expiresAt={hold.expiresAt} fallbackMs={catalog.holdMinutes * 60_000} />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger" data-testid="flow-error">
            {error}
          </p>
        )}

        {/* 1. Experience (on the general booking page) */}
        {props.mode === "any" && categories.length > 1 && (
          <section className="ts-card space-y-4 p-5" data-testid="experience-step">
            <h3 className="t-h3">{t.book.stepExperience}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t.book.stepExperience}>
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={category === c}
                  onClick={() => {
                    setCategory(c);
                    const first = props.packages.find((p) => categoryOf(p) === c);
                    if (first) pickPackage(first.id);
                  }}
                  className={`min-h-14 rounded-2xl border px-3 text-sm font-semibold ${category === c ? "border-brand bg-raised" : "border-line"}`}
                  data-testid={`experience-${c}`}
                >
                  {t.book.experiences[c]}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 2. Package */}
        <section className="ts-card space-y-4 p-5">
          <StepTitle n={1} title={t.book.stepPackage} done={!!pkg} />
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">{t.book.stepPackage}</legend>
            {packages.map((p) => (
              <label
                key={p.id}
                data-selected={p.id === packageId}
                className={`ts-package-card flex min-h-11 cursor-pointer flex-col rounded-2xl border p-4 ${p.id === packageId ? "border-brand bg-raised" : "border-line"}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="package" value={p.id} checked={p.id === packageId} onChange={() => pickPackage(p.id)} className="h-5 w-5 accent-[var(--ts-accent)]" />
                    {tl(p.name, locale)}
                  </span>
                  <span className="font-bold text-accent">
                    {priceLabel(p, formatINR, t.common.free)}
                  </span>
                </span>
                <span className="mt-1 pl-7 text-xs text-faint">
                  {p.pricing.kind === "fixed" ? durationText(p.durationMinutes) : t.book.timeAuto} · {t.common.upTo} {p.capacity} {t.common.guests}
                </span>
              </label>
            ))}
          </fieldset>
          {themes && themes.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-muted">{t.book.theme}</legend>
              <div className="flex flex-wrap gap-2">
                {themes.map((th) => (
                  <label key={th.id} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 ${th.id === themeId ? "border-accent bg-raised" : "border-line"}`}>
                    <input type="radio" name="theme" value={th.id} checked={th.id === themeId} onChange={() => setThemeId(th.id)} className="accent-[var(--ts-accent)]" />
                    {tl(th.name, locale)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </section>

        {/* Session: time and price decided from what the guest wants to do */}
        {pkg && (pkg.pricing.kind !== "fixed" || pkg.requiresTitle) && (
          <section className="ts-card space-y-4 p-5" data-testid="session-step">
            <h3 className="t-h3">{t.book.sessionTitle}</h3>
            {(pkg.pricing.kind === "title" || pkg.requiresTitle) &&
              (titles.length === 0 ? (
                <p className="text-sm text-muted" data-testid="no-titles">
                  {t.book.noTitles}
                </p>
              ) : (
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">{t.book.chooseTitle}</span>
                  <select className="ts-input" value={sessionInput.titleId ?? ""} onChange={(e) => changeInput({ titleId: e.target.value })} data-testid="title-select">
                    {titles.map((ti) => (
                      <option key={ti.id} value={ti.id}>
                        {ti.name} · {durationText(ti.runtimeMinutes)}
                        {ti.language ? ` · ${ti.language}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            {pkg.pricing.kind === "podcast" && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">{t.book.episodeLength}</span>
                  <select className="ts-input" value={sessionInput.episodeMinutes} onChange={(e) => changeInput({ episodeMinutes: Number(e.target.value) })} data-testid="episode-length">
                    {sessionRules.podcast.episodeLengths.map((m) => (
                      <option key={m} value={m}>
                        {m} {t.common.minutes}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">{t.book.episodes}</span>
                  <select className="ts-input" value={sessionInput.episodes} onChange={(e) => changeInput({ episodes: Number(e.target.value) })} data-testid="episodes">
                    {Array.from({ length: sessionRules.podcast.maxEpisodes }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {pkg.pricing.kind === "creator" && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">{t.book.reels}</span>
                  <select className="ts-input" value={sessionInput.reels} onChange={(e) => changeInput({ reels: Number(e.target.value) })} data-testid="reels">
                    {Array.from({ length: sessionRules.creator.maxReels + 1 }, (_, i) => i).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">{t.book.longVideos}</span>
                  <select className="ts-input" value={sessionInput.longVideos} onChange={(e) => changeInput({ longVideos: Number(e.target.value) })} data-testid="long-videos">
                    {Array.from({ length: sessionRules.creator.maxLongVideos + 1 }, (_, i) => i).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {pkg.pricing.kind === "hourly" && (
              <label className="block max-w-xs">
                <span className="mb-1 block text-sm text-muted">{t.book.hours}</span>
                <select className="ts-input" value={sessionInput.hours} onChange={(e) => changeInput({ hours: Number(e.target.value) })} data-testid="hours">
                  {Array.from({ length: sessionRules.space.maxHours - sessionRules.space.minHours + 1 }, (_, i) => i + sessionRules.space.minHours).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {pkg.pricing.kind === "fixed" && pkg.pricing.extraGuestPrice && pkg.pricing.baseGuests && (
              <p className="text-xs text-muted" data-testid="extra-guest-note">
                {t.book.extraGuestNote.replaceAll("{base}", String(pkg.pricing.baseGuests)).replaceAll("{price}", formatINR(pkg.pricing.extraGuestPrice))}
              </p>
            )}
            {session && pkg.pricing.kind !== "fixed" ? (
              <div className="rounded-xl bg-raised px-4 py-3 text-sm" data-testid="session-summary">
                <dl className="space-y-1">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">{t.book.workLabel[pkg.pricing.kind]}</dt>
                    <dd data-testid="work-time">{durationText(session.workMinutes)}</dd>
                  </div>
                  {session.setupMinutes > 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">{t.book.setupLabel}</dt>
                      <dd data-testid="setup-time">+ {durationText(session.setupMinutes)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3 border-t border-line pt-1 font-semibold">
                    <dt>{t.book.sessionTime}</dt>
                    <dd>
                      {durationText(session.durationMinutes)} · {formatINR(session.basePrice)}
                    </dd>
                  </div>
                </dl>
                {session.minimumApplied && (
                  <p className="mt-2 text-xs text-accent" data-testid="minimum-note">
                    {t.book.minimumNote.replaceAll("{min}", formatINR(session.startingPrice))}
                  </p>
                )}
                <p className="mt-2 text-xs text-faint" data-testid="gap-note">
                  {t.book.gapNote.replace("{gap}", String(hoursCfg.bufferMinutes))}
                </p>
              </div>
            ) : (
              resolved &&
              !resolved.ok &&
              resolved.reason === "NEED_WORK" && <p className="text-sm text-danger">{t.book.needWork}</p>
            )}
          </section>
        )}

        {/* 2. Add-ons */}
        {showAddOns && (
          <section className="ts-card space-y-3 p-5">
            <StepTitle n={2} title={t.book.stepAddOns} done={addOnIds.length > 0} />
            <div className="grid gap-2 sm:grid-cols-2">
              {availableAddOns.map((a) => {
                const on = addOnIds.includes(a.id);
                return (
                  <label key={a.id} className="ts-option-row" data-selected={on}>
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => setAddOnIds((xs) => (on ? xs.filter((x) => x !== a.id) : [...xs, a.id]))}
                        className="h-5 w-5 accent-[var(--ts-accent)]"
                        data-testid={`addon-${a.id}`}
                      />
                      {tl(a.name, locale)}
                    </span>
                    <span className="text-sm font-semibold text-accent">+{formatINR(a.price)}</span>
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. Date and slot */}
        <section className="ts-card scroll-mt-24 space-y-4 p-5" id="step-slot">
          <StepTitle n={3 + stepOffset} title={t.book.stepSlot} done={!!hold} />
          {/* Price and cancellation rules are visible BEFORE a time is chosen (same numbers as the review step). */}
          {!isFree && quote && (
            <div className="rounded-xl bg-raised px-4 py-3 text-sm" data-testid="policy-glance">
              <p className="font-semibold">{t.book.policyGlance}</p>
              {(quote.advance ?? 0) > 0 ? (
                <p className="mt-1 text-muted">
                  {catalog.refundTiers.map((r, i) => `${refundTiers[i] ? tl(refundTiers[i].label, locale) : `${r.minHoursBefore}h+`}: ${r.refundPercentOfAdvance}%`).join(" · ")}
                </p>
              ) : (
                <p className="mt-1 text-muted">{t.book.venueNote}</p>
              )}
            </div>
          )}
          {pkg && duration > 0 && (
            <BookingCalendar
              t={t}
              packageId={pkg.id}
              duration={duration}
              selected={date}
              minDate={minDate}
              maxDate={maxDate}
              onSelect={(d) => pickDate(d)}
              refreshKey={refreshTick}
            />
          )}
          <label className="block max-w-xs">
            <span className="mb-1 block text-sm text-muted">{t.book.chooseDateTyped}</span>
            <input
              type="date"
              className="ts-input"
              min={minDate}
              max={maxDate}
              value={date}
              onChange={(e) => e.target.value && pickDate(e.target.value)}
              data-testid="date-input"
            />
          </label>
          {duration > 0 && slotsLoading && !slots && <p className="text-sm text-muted">{t.book.loadingSlots}</p>}
          {slotsFailed && (
            <p role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger" data-testid="slots-failed">
              {t.book.slotsFailed}
              <button type="button" className="ts-btn ts-btn-ghost text-sm" onClick={() => loadSlots(true)} data-testid="slots-retry">
                {t.book.slotsRetry}
              </button>
            </p>
          )}
          {slots && !slotsFailed && visibleSlots.length === 0 && <p className="text-sm text-muted">{t.book.noSlots}</p>}
          {visibleSlots.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs" data-testid="slot-legend">
              <span className="inline-flex items-center gap-1.5">
                <span className="ts-swatch" data-status="available" />
                {t.book.slotLegend.available}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="ts-swatch" data-status="booked" />
                {t.book.slotLegend.booked}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="ts-swatch" data-status="held" />
                {t.book.slotLegend.held}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="ts-swatch" data-status="mine" />
                {t.book.slotLegend.mine}
              </span>
              <span className="ml-auto inline-flex items-center gap-1.5 font-semibold text-ok" data-testid="slots-live">
                <span className="ts-live-dot" aria-hidden="true" />
                {t.book.slotsLive}
              </span>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label={t.book.stepSlot}>
            {visibleSlots.map((s) => {
              const mine = hold?.start === s.start;
              const disabled = s.status !== "available" && !mine;
              const word = s.status === "booked" ? t.book.booked : s.status === "held" ? t.book.held : t.book.closed;
              return (
                <button
                  key={s.start}
                  type="button"
                  disabled={disabled}
                  aria-pressed={mine}
                  onClick={() => !mine && pickSlot(s)}
                  data-testid="slot"
                  data-start={s.start}
                  data-status={mine ? "mine" : s.status}
                  className="ts-chip"
                >
                  {timeLabel(s.start)}
                  <small>{disabled ? word : t.book.until.replace("{time}", timeLabel(s.end))}</small>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Details */}
        <section className="ts-card scroll-mt-24 space-y-4 p-5" id="step-details">
          <StepTitle n={4 + stepOffset} title={t.book.stepDetails} done={detailsOk} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span id="guest-count-label" className="mb-1 block text-sm text-muted">
                {t.book.guestCount}
              </span>
              <div className="ts-stepper" role="group" aria-labelledby="guest-count-label">
                <button type="button" aria-label={t.book.guestMinus} onClick={() => setGuestCount(Math.max(1, Math.min(guestCount, capacity) - 1))} disabled={Math.min(guestCount, capacity) <= 1} data-testid="guest-minus">
                  −
                </button>
                <output data-testid="guest-count" aria-live="polite">
                  {Math.min(guestCount, capacity)}
                </output>
                <button type="button" aria-label={t.book.guestPlus} onClick={() => setGuestCount(Math.min(capacity, Math.min(guestCount, capacity) + 1))} disabled={Math.min(guestCount, capacity) >= capacity} data-testid="guest-plus">
                  +
                </button>
              </div>
              <span className="mt-1 block text-xs text-faint">
                {t.common.upTo} {capacity} {t.common.guests} · {t.book.adultsOnly}
              </span>
            </div>
            <label className="block">
              <span className="mb-1 block text-sm text-muted">{t.book.name}</span>
              <input className="ts-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} data-testid="guest-name" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted">{t.book.email}</span>
              <input className="ts-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="guest-email" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-sm text-muted">{t.book.specialRequests}</span>
              <textarea className="ts-input min-h-20" maxLength={1000} value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} data-testid="special-requests" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted">{t.book.phone}</span>
              <span className="flex gap-2">
                <input
                  className="ts-input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, ""));
                    setOtpOk(false);
                    setOtpSent(false);
                  }}
                  data-testid="guest-phone"
                />
                {otpRequired && (
                  <button type="button" className="ts-btn ts-btn-ghost shrink-0 text-sm" disabled={!/^[6-9]\d{9}$/.test(phone)} onClick={sendOtp} data-testid="send-otp">
                    {t.book.sendOtp}
                  </button>
                )}
              </span>
            </label>
            {otpSent && !otpOk && (
              <label className="block">
                <span className="mb-1 block text-sm text-muted">{t.book.otp}</span>
                <span className="flex gap-2">
                  <input className="ts-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} data-testid="otp-input" />
                  <button type="button" className="ts-btn ts-btn-ghost shrink-0 text-sm" onClick={verifyOtp} data-testid="verify-otp">
                    {t.book.verifyOtp}
                  </button>
                </span>
                {otpIsMock && <span className="mt-1 block text-xs text-faint">{t.book.otpTestMode}</span>}
              </label>
            )}
          </div>
          {otpMsg && (
            <p className={`text-sm ${otpOk ? "text-ok" : "text-muted"}`} role="status" data-testid="otp-status">
              {otpMsg}
            </p>
          )}
        </section>

        {/* 5. Review: rules and refund tiers BEFORE the pay button */}
        <section className="ts-card space-y-4 p-5" id="checkout">
          <StepTitle n={5 + stepOffset} title={t.book.stepReview} done={consentOk} />
          <h3 className="font-semibold">{t.book.beforePay}</h3>
          {!isFree && (
            <div className="flex flex-wrap items-end gap-2" data-testid="coupon">
              <label className="block min-w-0 flex-1">
                <span className="mb-1 block text-sm text-muted">{t.book.couponLabel}</span>
                <input className="ts-input uppercase" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} maxLength={40} data-testid="coupon-input" />
              </label>
              <button type="button" className="ts-btn ts-btn-ghost text-sm" onClick={applyCoupon} disabled={!couponInput.trim()} data-testid="coupon-apply">
                {t.book.couponApply}
              </button>
              {couponMsg && (
                <p className={`w-full text-sm ${coupon ? "text-ok" : "text-danger"}`} role="status" data-testid="coupon-status">
                  {couponMsg}
                </p>
              )}
            </div>
          )}
          {!isFree && advancePercent > 0 && (
            <fieldset className="space-y-1" data-testid="pay-plan">
              <legend className="mb-1 text-sm font-semibold text-muted">{props.upi ? t.book.payMethodTitle : t.book.payPlanTitle}</legend>
              {(props.upi ? (["advance", "full", "venue"] as const) : (["advance", "full"] as const)).map((plan) => (
                <label key={plan} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-4 ${payPlan === plan ? "border-brand bg-raised" : "border-line"}`}>
                  <input type="radio" name="payplan" checked={payPlan === plan} onChange={() => setPayPlan(plan)} className="h-5 w-5 accent-[var(--ts-accent)]" data-testid={`pay-${plan}`} />
                  <span className="text-sm">
                    {plan === "advance"
                      ? (props.upi ? t.book.payUpiAdvance : t.book.payAdvance).replace("{pct}", String(advancePercent))
                      : plan === "full"
                        ? props.upi
                          ? t.book.payUpiFull
                          : t.book.payFull
                        : t.book.payCash}
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {!isFree && quote?.advance === 0 && (
            <p className="rounded-xl bg-raised px-4 py-3 text-sm" data-testid="venue-note">
              {t.book.venueNote}
            </p>
          )}
          {!isFree && (quote?.advance ?? 0) > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-muted">{t.book.refundTitle}</h4>
              <ul className="mt-2 space-y-1 text-sm" data-testid="refund-tiers">
                {catalog.refundTiers.map((r, i) => (
                  <li key={r.minHoursBefore} className="flex justify-between gap-3 border-b border-line py-1">
                    <span>{refundTiers[i] ? tl(refundTiers[i].label, locale) : `${r.minHoursBefore}h+`}</span>
                    <strong>{r.refundPercentOfAdvance}%</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <TermsConsent
            t={t}
            locale={locale}
            checked={agreeTerms}
            onChange={setAgreeTerms}
            needsRecording={needsRecordingConsent}
            addendum={addendum}
            refunds={!isFree && (quote?.advance ?? 0) > 0 ? catalog.refundTiers.map((r, i) => ({ label: refundTiers[i] ? tl(refundTiers[i].label, locale) : `${r.minHoursBefore}h+`, percent: r.refundPercentOfAdvance })) : null}
          />
          {!canPay && !paying && (
            // Why the button does not work yet, each item a jump to the step that is missing.
            <div className="rounded-xl border border-line bg-raised p-3 text-sm" data-testid="pay-missing">
              <p className="font-semibold">{t.book.missingTitle}</p>
              <ul className="mt-1 space-y-1">
                {missing.map((m) => (
                  <li key={m.key}>
                    <button type="button" className="inline-flex min-h-11 items-center gap-2 text-left text-accent underline underline-offset-4" onClick={() => goTo(m.key)} data-testid={`missing-${m.key}`}>
                      <span aria-hidden="true">→</span> {m.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {props.upi && !isFree && advancePercent > 0 && payPlan !== "venue" && (
            <p className="rounded-xl border border-line bg-raised p-3 text-center text-sm" data-testid="pay-upi-only">
              <strong>{t.book.payUpiOnly}</strong> {t.book.payUpiNote}
            </p>
          )}
          <button
            type="button"
            className="ts-btn ts-btn-primary w-full text-base aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
            aria-disabled={!canPay}
            onClick={() => (canPay ? pay() : missing[0] && goTo(missing[0].key))}
            data-testid="pay-button"
          >
            {paying
              ? t.book.paying
              : isFree
                ? t.book.confirmFree
                : (quote?.advance ?? 0) === 0
                  ? t.book.confirmVenue.replace("{amount}", formatINR(quote?.total ?? 0))
                  : props.upi
                    ? `${t.book.payUpiButton} ${formatINR(quote?.advance ?? 0)}`
                    : `${t.book.pay} ${formatINR(quote?.advance ?? 0)}`}
          </button>
          {props.gateway && !isFree && advancePercent > 0 && (
            <p className="text-center text-sm text-muted" data-testid="pay-trust">
              {t.book.payTrust}
            </p>
          )}
        </section>
      </div>

      {/* Itemised summary, the same numbers the server charges. */}
      <aside className="lg:sticky lg:top-24 lg:h-fit">
        <div className="ts-card p-5" data-testid="quote">
          <h3 className="t-h3">{t.book.summary}</h3>
          {quote && (
            <dl className="mt-4 space-y-2 text-sm">
              {quote.lines.map((l, i) => (
                <div key={i} className="flex justify-between gap-3">
                  <dt className="text-muted">{tl(l.label, locale)}</dt>
                  <dd>{formatINR(l.amount)}</dd>
                </div>
              ))}
              {quote.discount > 0 && (
                <div className="flex justify-between gap-3 text-ok" data-testid="quote-discount">
                  <dt>
                    {t.book.discount} ({coupon?.code})
                  </dt>
                  <dd>−{formatINR(quote.discount)}</dd>
                </div>
              )}
              <div className="ts-summary-row border-t border-line pt-2">
                <dt className="text-muted">{t.book.subtotal}</dt>
                <dd>{formatINR(quote.subtotal)}</dd>
              </div>
              <div className="ts-summary-row">
                <dt className="text-muted">
                  {tl(bookingCfg.taxLabel, locale)} ({catalog.taxPercent}%)
                </dt>
                <dd>{formatINR(quote.tax)}</dd>
              </div>
              <div className="ts-summary-row" data-emphasis="true">
                <dt>{t.book.total}</dt>
                <dd data-testid="quote-total">{formatINR(quote.total)}</dd>
              </div>
              {!isFree && quote.advance === 0 && (
                <div className="flex justify-between gap-3 rounded-lg bg-raised px-3 py-2 font-semibold text-accent" data-testid="pay-at-venue">
                  <dt>{t.book.balanceVenue}</dt>
                  <dd>{formatINR(quote.total)}</dd>
                </div>
              )}
              {!isFree && quote.advance > 0 && (
                <>
                  <div className="flex justify-between gap-3 rounded-lg bg-raised px-3 py-2 font-semibold text-accent">
                    <dt>
                      {t.book.advanceNow} · {advancePercent}%
                    </dt>
                    <dd data-testid="quote-advance">{formatINR(quote.advance)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 px-3">
                    <dt className="text-muted">{t.book.balanceVenue}</dt>
                    <dd data-testid="quote-balance">{formatINR(quote.balance)}</dd>
                  </div>
                </>
              )}
            </dl>
          )}
          {!quote && <p className="mt-3 text-sm text-muted">{t.book.selectPackageFirst}</p>}
        </div>
      </aside>

      {hold && quote && <StickyCheckoutBar total={formatINR(quote.total)} totalLabel={t.book.stickyTotal} cta={t.book.stickyReview} />}
    </div>
  );
}

/** Hold countdown. Ticks on its own so only this number re-renders each second, not the booking flow. */
function HoldCountdown({ expiresAt, fallbackMs }: { expiresAt: string; fallbackMs: number }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const remainingMs = now === 0 ? fallbackMs : Date.parse(expiresAt) - now;
  const mm = Math.max(0, Math.floor(remainingMs / 60000));
  const ss = String(Math.max(0, Math.floor((remainingMs % 60000) / 1000))).padStart(2, "0");
  return (
    <span className="font-heading text-xl font-extrabold tabular-nums text-accent" data-testid="hold-countdown" aria-label={`${mm}:${ss}`}>
      {mm}:{ss}
    </span>
  );
}

/**
 * Mobile sticky action: one primary button on screen. It hides while the review/pay section (#checkout) is visible.
 * It watches that section itself, so scrolling past it re-renders only this bar, never the booking flow.
 */
function StickyCheckoutBar({ total, totalLabel, cta }: { total: string; totalLabel: string; cta: string }) {
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  useEffect(() => {
    const el = document.getElementById("checkout");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setCheckoutVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (checkoutVisible) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg px-4 py-3 shadow-[var(--ts-shadow-cover)] lg:hidden" data-testid="sticky-cta">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <span className="text-sm">
          <span className="block text-muted">{totalLabel}</span>
          <strong className="text-lg">{total}</strong>
        </span>
        <button type="button" className="ts-btn ts-btn-primary" onClick={() => document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth", block: "start" })} data-testid="sticky-cta-button">
          {cta}
        </button>
      </div>
    </div>
  );
}

type RazorpayCtor = new (opts: Record<string, unknown>) => { open: () => void };

/** Loads Razorpay Checkout and resolves with its signed result, or null if the guest closes it. */
function openRazorpay(o: { keyId: string; orderId: string; amount: number; name: string; email: string; phone: string }) {
  return new Promise<{ paymentId: string; signature: string } | null>((resolve) => {
    const start = () => {
      const Ctor = (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay;
      if (!Ctor) return resolve(null);
      new Ctor({
        key: o.keyId,
        order_id: o.orderId,
        amount: o.amount, // paise
        currency: "INR",
        name: "THIRD SPACE",
        prefill: { name: o.name, email: o.email, contact: o.phone },
        theme: { color: "#5b5ce2" },
        handler: (r: { razorpay_payment_id: string; razorpay_signature: string }) => resolve({ paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
        modal: { ondismiss: () => resolve(null) },
      }).open();
    };
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) return start();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = start;
    s.onerror = () => resolve(null);
    document.body.appendChild(s);
  });
}
