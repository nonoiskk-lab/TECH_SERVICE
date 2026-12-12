import { describe, it, expect, vi } from "vitest";
import { assertEnv, checkEnv, fatalProblems, maskValue, maskedVpa } from "@/lib/env-check";
import { isValidVpa } from "@/lib/upi";

const prod = { NODE_ENV: "production" };
const row = (env: Record<string, string>, id: string) => checkEnv(env).find((r) => r.id === id)!;

describe("env-check: the UPI silent-fallback trap", () => {
  it("PAYMENTS_MODE=upi with an invalid VPA raises the check instead of silently becoming pay-at-venue", () => {
    for (const bad of ["nobank", "a@b", "two@@bank", "name@123", "has space@ybl"]) {
      const env = { ...prod, PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: bad };
      expect(isValidVpa(bad), bad).toBe(false);
      const r = row(env, "upi");
      expect(r.ok, bad).toBe(false);
      expect(r.label).toBe("UPI NOT configured");
      expect(r.note).toContain("THIRD_SPACE_UPI_ID");
      expect(fatalProblems(checkEnv(env)).map((p) => p.id)).toContain("upi");
      expect(() => assertEnv(env), bad).toThrow(/THIRD_SPACE_UPI_ID/);
    }
  });

  it("with no THIRD_SPACE_UPI_ID set, UPI uses the UPI ID from the owner's Axis Bank QR", () => {
    const r = row({ ...prod, PAYMENTS_MODE: "upi" }, "upi");
    expect(r.ok).toBe(true);
    expect(r.note).toContain("MA***@AXISBANK");
    expect(r.note).toContain("LovBites Hospitality Group");
  });

  it("the failure message names the variable and shows only a masked value", () => {
    const env = { ...prod, PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "secretname-no-bank" };
    let msg = "";
    try {
      assertEnv(env);
    } catch (e) {
      msg = (e as Error).message;
    }
    expect(msg).toContain("THIRD_SPACE_UPI_ID");
    expect(msg).toContain("se***");
    expect(msg).not.toContain("secretname-no-bank");
  });

  it("a valid VPA is green, shows the masked VPA, and the boot is allowed", () => {
    const env = { ...prod, PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "thirdspace@okaxis" };
    const r = row(env, "upi");
    expect(r.ok).toBe(true);
    expect(r.label).toBe("UPI configured");
    expect(r.note).toContain("th***@okaxis");
    expect(r.note).not.toContain("thirdspace@okaxis");
    expect(() => assertEnv(env)).not.toThrow();
  });

  it("a typo in PAYMENTS_MODE is fatal in production (it would fall through to pay-at-venue)", () => {
    for (const typo of ["UPI", "upi-only", "upii"]) {
      const env = { ...prod, PAYMENTS_MODE: typo, THIRD_SPACE_UPI_ID: "thirdspace@okaxis" };
      expect(() => assertEnv(env), typo).toThrow(/PAYMENTS_MODE/);
    }
    // surrounding spaces are trimmed by the app, so they are fine
    expect(() => assertEnv({ ...prod, PAYMENTS_MODE: " upi ", THIRD_SPACE_UPI_ID: "thirdspace@okaxis" })).not.toThrow();
  });

  it("half a Razorpay key pair, or PAYMENTS_MODE=razorpay without keys, is fatal in production", () => {
    expect(() => assertEnv({ ...prod, RAZORPAY_KEY_ID: "rzp_live_x" })).toThrow(/RAZORPAY_KEY_SECRET/);
    expect(() => assertEnv({ ...prod, PAYMENTS_MODE: "razorpay" })).toThrow(/RAZORPAY_KEY_ID/);
  });

  it("outside production the problem is only logged, and ENV_CHECK_ENFORCE=off is the kill switch", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => assertEnv({ NODE_ENV: "development", PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "nobank" })).not.toThrow();
    expect(() => assertEnv({ ...prod, PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "nobank", ENV_CHECK_ENFORCE: "off" })).not.toThrow();
    expect(warn).toHaveBeenCalled();
    expect(err).toHaveBeenCalled();
    warn.mockRestore();
    err.mockRestore();
  });

  it("reports RAZORPAY_WEBHOOK_SECRET as not required in UPI mode, and as missing when Razorpay is active", () => {
    const upi = row({ ...prod, PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "thirdspace@okaxis" }, "razorpay-webhook");
    expect(upi.ok).toBe(true);
    expect(upi.note).toBe("Not required in UPI mode");
    const live = row({ ...prod, RAZORPAY_KEY_ID: "a", RAZORPAY_KEY_SECRET: "b" }, "razorpay-webhook");
    expect(live.ok).toBe(false);
    expect(live.note).toContain("RAZORPAY_WEBHOOK_SECRET missing");
  });

  it("flags the other go-live gaps: cron secret, notifications, SITE_URL on vercel.app, pay-at-venue", () => {
    const env = { ...prod, SITE_URL: "https://third-space-gamma.vercel.app" };
    expect(row(env, "cron").ok).toBe(false);
    expect(row(env, "whatsapp").ok).toBe(false);
    expect(row(env, "email").ok).toBe(false);
    expect(row(env, "site-url").ok).toBe(false);
    expect(row(env, "payment-active").note).toMatch(/Pay at venue/);
    const good = { ...env, SITE_URL: "https://thirdspace.example", CRON_SECRET: "x", WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1", RESEND_API_KEY: "k", EMAIL_FROM: "a@b.in" };
    expect(row(good, "cron").ok).toBe(true);
    expect(row(good, "whatsapp").ok).toBe(true);
    expect(row(good, "email").ok).toBe(true);
    expect(row(good, "site-url").ok).toBe(true);
  });

  it("masks values", () => {
    expect(maskValue("")).toBe("(not set)");
    expect(maskValue("thirdspace@okaxis")).toBe("th***@okaxis");
    expect(maskValue("abcdef")).toBe("ab*** (6 characters)");
    expect(maskedVpa({ THIRD_SPACE_UPI_ID: " ab@ybl " })).toBe("ab***@ybl");
  });
});
