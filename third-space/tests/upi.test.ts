import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanUtr, isValidUtr, isValidVpa, upiUri } from "@/lib/upi";

describe("UPI helpers", () => {
  it("accepts real-looking UPI IDs and rejects the rest", () => {
    for (const ok of ["thirdspace@okaxis", "third.space-1@ybl", "9031627292@paytm", "name_x@oksbi"]) expect(isValidVpa(ok), ok).toBe(true);
    for (const bad of ["", "nobank", "a@b", "@okaxis", "two@@bank", "name@bank name", "x".repeat(70) + "@ybl", "name@123"]) expect(isValidVpa(bad), bad).toBe(false);
  });

  it("accepts a transaction ID the way apps show it and ignores spaces and case", () => {
    expect(isValidUtr("412345678901")).toBe(true);
    expect(isValidUtr(" 4123 4567 8901 ")).toBe(true);
    expect(isValidUtr("axisabc123456")).toBe(true);
    expect(cleanUtr(" axis ab 12 ")).toBe("AXISAB12");
    for (const bad of ["", "1234567", "12345 67", "ab!@#$%^&*()", "x".repeat(31)]) expect(isValidUtr(bad), bad).toBe(false);
  });

  it("builds the standard UPI link with the amount in rupees, INR, and %20 for spaces", () => {
    const u = upiUri({ vpa: "thirdspace@okaxis", name: "THIRD SPACE", amountPaise: 125050, note: "TS-ABC123" });
    expect(u.startsWith("upi://pay?")).toBe(true);
    const q = new URLSearchParams(u.replace("upi://pay?", ""));
    expect(q.get("pa")).toBe("thirdspace@okaxis");
    expect(q.get("pn")).toBe("THIRD SPACE");
    expect(q.get("am")).toBe("1250.50");
    expect(q.get("cu")).toBe("INR");
    expect(q.get("tn")).toBe("TS-ABC123");
    expect(u).not.toContain("+");
  });
});

describe("payment mode with UPI", () => {
  const keep = { ...process.env };
  afterEach(() => {
    process.env = { ...keep };
    vi.resetModules();
  });
  async function mode(env: Record<string, string>) {
    for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "PAYMENTS_MODE", "THIRD_SPACE_UPI_ID"]) delete process.env[k];
    Object.assign(process.env, env);
    vi.resetModules();
    return (await import("@/server/payments")).paymentMode();
  }
  it("is on only when PAYMENTS_MODE=upi and a valid UPI ID is set", async () => {
    expect(await mode({ PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "thirdspace@okaxis" })).toBe("upi");
  });
  it("falls back to pay-at-venue when the UPI ID is missing or invalid, so the site never shows a payment that cannot work", async () => {
    expect(await mode({ PAYMENTS_MODE: "upi" })).toBe("venue");
    expect(await mode({ PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "not-a-upi-id" })).toBe("venue");
  });
  it("Razorpay keys win over UPI", async () => {
    expect(await mode({ PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "thirdspace@okaxis", RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "s" })).toBe("razorpay");
  });
});
