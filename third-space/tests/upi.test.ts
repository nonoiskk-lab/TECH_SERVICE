import { describe, it, expect, vi, afterEach } from "vitest";
import { bharatQrMcc, bharatQrName, bharatQrTxnRef, bharatQrUpiId, bharatQrWithAmount, parseEmv, cleanUtr, emvCrc, isValidUtr, isValidVpa, upiUri } from "@/lib/upi";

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
  it("uses the owner's bank-QR UPI ID when none is set, and falls back to pay-at-venue when the one set is invalid", async () => {
    expect(await mode({ PAYMENTS_MODE: "upi" })).toBe("upi");
    expect(await mode({ PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "not-a-upi-id" })).toBe("venue");
  });
  it("Razorpay keys win over UPI", async () => {
    expect(await mode({ PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "thirdspace@okaxis", RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "s" })).toBe("razorpay");
  });
});

describe("BharatQR (an example bank-issued payment QR)", () => {
  // A real EMVCo/BharatQR payload (the venue's old Axis Bank standee, kept here as a fixture now that the live
  // contact.upiQr is empty) so these parsing-function tests don't depend on whichever bank account is live.
  const real =
    "000201010211021646049010868231440415512260008682313061661000200868231540826UTIB000503492602002174342026460010A0000005240128MAB.037136050340007@AXISBANK27530010A00000052401350063241113089668612026112011130828528140010A0000005245204581253033565502015802IN5923LOVBITES HOSPITALITY GR6007DHANBAD610682600162550518006324111308966861061720261120111308285070831963913630494E7";
  it("reads the UPI ID out of the owner's Axis Bank QR and checks its checksum", () => {
    expect(emvCrc(real.slice(0, -4))).toBe(real.slice(-4));
    expect(bharatQrUpiId(real)).toBe("MAB.037136050340007@AXISBANK");
    expect(bharatQrName(real)).toBe("LOVBITES HOSPITALITY GR");
    expect(bharatQrMcc(real)).toBe("5812");
  });
  it("the pay link carries the venue's UPI ID, the exact amount and its merchant code, so apps fill the amount in", () => {
    const u = new URLSearchParams(upiUri({ vpa: "MAB.037136050340007@AXISBANK", name: "LovBites Hospitality Group", amountPaise: 112041, note: "TS-ABC123", mc: "5812" }).replace("upi://pay?", ""));
    expect(u.get("pa")).toBe("MAB.037136050340007@AXISBANK");
    expect(u.get("am")).toBe("1120.41");
    expect(u.get("mc")).toBe("5812");
    expect(u.get("tn")).toBe("TS-ABC123");
  });
  it("adds the amount to the bank QR and keeps every bank field exactly as issued", () => {
    const withAmt = bharatQrWithAmount(real, 100)!;
    expect(emvCrc(withAmt.slice(0, -4))).toBe(withAmt.slice(-4));
    expect(bharatQrUpiId(withAmt)).toBe("MAB.037136050340007@AXISBANK");
    const a = parseEmv(real)!;
    const b = parseEmv(withAmt)!;
    expect(b["54"]).toBe("1.00");
    for (const k of Object.keys(a)) if (k !== "63") expect(b[k], k).toBe(a[k]);
    expect(Object.keys(b).length).toBe(Object.keys(a).length + 1);
    expect(bharatQrTxnRef(real)).toBe("00632411130896686120261120111308285");
    expect(bharatQrWithAmount(real, 0)).toBeNull();
    expect(bharatQrWithAmount("not a qr", 100)).toBeNull();
  });
  it("rejects a QR that was changed, cut short or is not a payment QR", () => {
    expect(bharatQrUpiId(real.replace("MAB.037136050340007", "MAB.037136050340008"))).toBeNull();
    expect(bharatQrUpiId(real.slice(0, -10))).toBeNull();
    expect(bharatQrUpiId("upi://pay?pa=x@okaxis")).toBeNull();
    expect(bharatQrUpiId("")).toBeNull();
  });
  it("builds a valid QR for a test UPI ID", () => {
    const tlv = (tag: string, v: string) => tag + String(v.length).padStart(2, "0") + v;
    const body = "000201010211" + tlv("26", tlv("00", "A000000524") + tlv("01", "thirdspace.test@okaxis")) + "5802IN5911THIRD SPACE6304";
    expect(bharatQrUpiId(body + emvCrc(body))).toBe("thirdspace.test@okaxis");
  });
});
