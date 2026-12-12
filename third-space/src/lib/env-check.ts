/**
 * Go-live environment check (pure: takes an env object, no I/O, safe to unit test).
 *
 * Why it exists: `paymentMode()` quietly falls back to "venue" (no online payment) when PAYMENTS_MODE=upi but the UPI ID is
 * missing or malformed. The site then looks fine while collecting no money. This check turns that silent fallback, and the
 * other "looks configured but is not" states, into (a) a failed production boot for the ones that lose money, and
 * (b) a red/green go-live list in /admin for the rest.
 *
 * Kill switch: ENV_CHECK_ENFORCE=off downgrades the boot failure to a console error (the /admin rows stay red).
 */
import { z } from "zod";
import { isValidVpa } from "./upi";
import { CONTACT_DEFAULTS } from "@/config/site";

export type EnvRow = {
  id: string;
  label: string;
  ok: boolean;
  /** Fails the production boot when not ok. */
  fatal: boolean;
  note: string;
};

type Env = Record<string, string | undefined>;

const PAYMENT_MODES = ["upi", "razorpay", "mock", "venue"] as const;
const PaymentsModeSchema = z.enum(PAYMENT_MODES);

const get = (env: Env, k: string) => (env[k] ?? "").trim();

/** Shows enough of a value to recognise it, never all of it: "th***@okaxis", "ab***", "(not set)". */
export function maskValue(v: string): string {
  const s = v.trim();
  if (!s) return "(not set)";
  const at = s.indexOf("@");
  if (at > 0) return `${s.slice(0, Math.min(2, at))}***${s.slice(at)}`;
  return `${s.slice(0, 2)}*** (${s.length} characters)`;
}

/** The VPA the site would actually use (what contact.upiId reads), masked for display. */
export function maskedVpa(env: Env): string {
  return maskValue(get(env, "THIRD_SPACE_UPI_ID") || CONTACT_DEFAULTS.upiId);
}

export function checkEnv(env: Env = process.env): EnvRow[] {
  const rows: EnvRow[] = [];
  const production = get(env, "NODE_ENV") === "production";
  const rawMode = get(env, "PAYMENTS_MODE");
  const parsedMode = rawMode ? PaymentsModeSchema.safeParse(rawMode) : null;
  // Same rule as contact.upiId: the env var wins, otherwise the UPI ID from the owner's own bank QR.
  const vpa = get(env, "THIRD_SPACE_UPI_ID") || CONTACT_DEFAULTS.upiId;
  const keyId = get(env, "RAZORPAY_KEY_ID");
  const keySecret = get(env, "RAZORPAY_KEY_SECRET");
  const haveKeys = !!(keyId && keySecret);
  const mode: "razorpay" | "upi" | "mock" | "venue" = haveKeys
    ? "razorpay"
    : parsedMode?.success && parsedMode.data !== "razorpay"
      ? parsedMode.data
      : production
        ? "venue"
        : "mock";

  // 1. PAYMENTS_MODE must be a value we know. A typo ("UPI ", "upi-only") would otherwise fall through to "venue".
  rows.push({
    id: "payments-mode-value",
    label: "PAYMENTS_MODE value",
    ok: !parsedMode || parsedMode.success,
    fatal: true,
    note: !parsedMode ? "Not set (production default: pay at venue)" : parsedMode.success ? `PAYMENTS_MODE=${parsedMode.data}` : `PAYMENTS_MODE has the value "${rawMode.slice(0, 20)}", which is not one of ${PAYMENT_MODES.join(", ")}. The site would silently fall back to pay at venue.`,
  });

  // 2. UPI: when UPI mode is asked for, the VPA must be valid. This is the silent-fallback trap.
  if (rawMode === "upi") {
    const valid = isValidVpa(vpa);
    rows.push({
      id: "upi",
      label: valid ? "UPI configured" : "UPI NOT configured",
      ok: valid,
      fatal: true,
      note: valid
        ? `Guests pay ${maskValue(vpa)} (name shown in their app: ${get(env, "THIRD_SPACE_UPI_NAME") || CONTACT_DEFAULTS.upiName}).`
        : `PAYMENTS_MODE=upi but THIRD_SPACE_UPI_ID is not a valid UPI ID. Value seen: ${maskValue(vpa)}. Until it is fixed the site falls back to pay at venue and collects no money.`,
    });
  } else {
    rows.push({ id: "upi", label: "UPI", ok: rawMode !== "upi", fatal: false, note: `Not enabled (PAYMENTS_MODE=${rawMode || "not set"}).` });
  }

  // 3. Half a Razorpay key pair, or PAYMENTS_MODE=razorpay without keys, also falls back silently.
  const halfKeys = !!keyId !== !!keySecret;
  const razorpayWithoutKeys = rawMode === "razorpay" && !haveKeys;
  rows.push({
    id: "razorpay-keys",
    label: "Razorpay keys",
    ok: !(halfKeys || razorpayWithoutKeys),
    fatal: true,
    note: halfKeys
      ? `Only one of RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET is set (${keyId ? "RAZORPAY_KEY_SECRET" : "RAZORPAY_KEY_ID"} is missing). Online payments stay off.`
      : razorpayWithoutKeys
        ? "PAYMENTS_MODE=razorpay but RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not set. Online payments stay off."
        : haveKeys
          ? "Both keys set (Razorpay is used)."
          : "Not used right now.",
  });

  // 4. Webhook secret only matters when Razorpay is the active gateway.
  rows.push(
    mode === "razorpay"
      ? { id: "razorpay-webhook", label: "Razorpay webhook", ok: !!get(env, "RAZORPAY_WEBHOOK_SECRET"), fatal: false, note: get(env, "RAZORPAY_WEBHOOK_SECRET") ? "RAZORPAY_WEBHOOK_SECRET set" : "RAZORPAY_WEBHOOK_SECRET missing: payment confirmations from Razorpay are refused" }
      : { id: "razorpay-webhook", label: "Razorpay webhook", ok: true, fatal: false, note: mode === "upi" ? "Not required in UPI mode" : "Not required (Razorpay is not the active gateway)" },
  );

  // 5. What the guest is actually offered right now.
  rows.push({
    id: "payment-active",
    label: "Online advance",
    ok: mode === "upi" || mode === "razorpay",
    fatal: false,
    note: { upi: "UPI advance is collected and staff verify each payment", razorpay: "Razorpay advance is collected", mock: "Mock: no real money moves (test only)", venue: "Pay at venue: no advance is collected online" }[mode],
  });

  // 6. Scheduled jobs: vercel.json schedules /api/cron/run; without the secret every run is refused.
  rows.push({
    id: "cron",
    label: "Scheduled jobs",
    ok: !!get(env, "CRON_SECRET"),
    fatal: false,
    note: get(env, "CRON_SECRET") ? "CRON_SECRET set" : "CRON_SECRET missing: the cron job is scheduled but every run is refused, so holds, reminders and UPI auto-release do not run",
  });

  // 7. Notifications.
  const wa = !!(get(env, "WHATSAPP_TOKEN") && get(env, "WHATSAPP_PHONE_NUMBER_ID"));
  const mail = !!(get(env, "RESEND_API_KEY") && get(env, "EMAIL_FROM"));
  rows.push({ id: "whatsapp", label: "WhatsApp Business API", ok: wa, fatal: false, note: wa ? "Connected" : "Not connected: guest messages wait in Messages" });
  rows.push({ id: "email", label: "Email provider", ok: mail, fatal: false, note: mail ? "Connected" : "Not connected: guest messages wait in Messages" });

  // 8. OTP.
  const otp = get(env, "OTP_MODE") || (production ? "off" : "mock");
  rows.push({
    id: "otp",
    label: "OTP delivery",
    ok: false,
    fatal: false,
    note: otp === "sms" ? "SMS mode is selected but no SMS provider is wired in the code yet: sending a code fails" : otp === "mock" ? "Mock: code 123456 is shown on screen" : "Off: phone numbers are not verified",
  });

  // 9. Site URL.
  const site = get(env, "SITE_URL");
  const bad = !site || /localhost|127\.0\.0\.1|\.vercel\.app/i.test(site);
  rows.push({
    id: "site-url",
    label: "SITE_URL (real domain)",
    ok: !bad,
    fatal: false,
    note: bad ? `SITE_URL is ${site ? `"${site}"` : "not set"}: links in messages, sitemap and canonical tags point to a temporary address` : `SITE_URL=${site}`,
  });

  return rows;
}

/** Rows that must stop a production boot. */
export function fatalProblems(rows: EnvRow[]): EnvRow[] {
  return rows.filter((r) => r.fatal && !r.ok);
}

/**
 * Called once when the server starts (src/instrumentation.ts). In production a fatal problem stops the boot with a message that
 * names the variable and the masked value seen. ENV_CHECK_ENFORCE=off turns the stop into a logged error.
 */
export function assertEnv(env: Env = process.env): void {
  const problems = fatalProblems(checkEnv(env));
  if (problems.length === 0) return;
  const text = `Environment check failed:\n${problems.map((p) => ` - ${p.label}: ${p.note}`).join("\n")}`;
  if (get(env, "NODE_ENV") !== "production") {
    console.warn(text);
    return;
  }
  if (get(env, "ENV_CHECK_ENFORCE").toLowerCase() === "off") {
    console.error(`${text}\n(ENV_CHECK_ENFORCE=off: continuing anyway)`);
    return;
  }
  throw new Error(text);
}
