/** UPI helpers (pure, safe to use in the browser and on the server). */

/** A UPI ID (VPA) such as name@bank. Letters, digits, dot, dash, underscore before the @; letters after it. */
export const isValidVpa = (v: string) => /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,31}$/.test(v.trim());

/**
 * The UPI transaction reference a guest finds in their app after paying (often called UTR, UPI Ref No. or Transaction ID).
 * Usually 12 digits; some apps show a longer alphanumeric id. Spaces and case are ignored.
 */
export const cleanUtr = (v: string) => v.replace(/\s+/g, "").toUpperCase();
export const isValidUtr = (v: string) => /^[A-Z0-9]{8,30}$/.test(cleanUtr(v));

/**
 * The standard UPI payment link. It is also what the QR code carries: any UPI app that scans it opens a payment to `vpa`
 * with the amount and note already filled in.
 */
export function upiUri({ vpa, name, amountPaise, note }: { vpa: string; name: string; amountPaise: number; note: string }) {
  const rupees = (amountPaise / 100).toFixed(2);
  const q = new URLSearchParams({ pa: vpa.trim(), pn: name, am: rupees, cu: "INR", tn: note });
  // URLSearchParams writes spaces as "+"; UPI apps expect %20.
  return `upi://pay?${q.toString().replace(/\+/g, "%20")}`;
}
