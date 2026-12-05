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

/**
 * Links that open one specific UPI app with the same payment filled in. They take the query part of `upiUri()`.
 * Not every phone has every app; the generic `upi://` link (any UPI app) is always shown beside these.
 */
export function upiAppLinks(uri: string) {
  const q = uri.replace(/^upi:\/\/pay\?/, "");
  return {
    gpay: `tez://upi/pay?${q}`,
    phonepe: `phonepe://pay?${q}`,
    paytm: `paytmmp://pay?${q}`,
  };
}

/** Where a guest finds the transaction ID, per app. Wording follows what each app calls it. */
export const UTR_HINTS: { app: string; where: string }[] = [
  { app: "Google Pay", where: "Open the payment, then tap \"UPI transaction ID\"." },
  { app: "PhonePe", where: "Open History, tap the payment, and look for \"UTR\" (also called Transaction ID)." },
  { app: "Paytm", where: "Open Balance & History, tap the payment, and look for \"UPI Ref No.\"." },
  { app: "Other apps and banks", where: "Look for \"UPI Ref No.\", \"UTR\" or \"Transaction ID\" in the payment details. It is usually 12 digits." },
];
