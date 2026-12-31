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
export function upiUri({ vpa, name, amountPaise, note, mc, tr }: { vpa: string; name: string; amountPaise: number; note: string; mc?: string | null; tr?: string | null }) {
  const rupees = (amountPaise / 100).toFixed(2);
  const q = new URLSearchParams({ pa: vpa.trim(), pn: name, am: rupees, cu: "INR", tn: note });
  // A merchant UPI ID (like the venue's Axis Bank one) carries its merchant category code, as the bank's own QR does.
  if (mc && /^\d{4}$/.test(mc)) q.set("mc", mc);
  // ...and the bank's transaction reference, which ties the payment to the venue's merchant terminal.
  if (tr && /^[A-Za-z0-9]{1,35}$/.test(tr)) q.set("tr", tr);
  // URLSearchParams writes spaces as "+"; UPI apps expect %20.
  // URLSearchParams also writes "@" as "%40"; some UPI apps read the payee only with a plain "@".
  return `upi://pay?${q.toString().replace(/\+/g, "%20").replace(/%40/g, "@")}`;
}

/**
 * BharatQR / EMVCo merchant QR (the printed "Scan here to pay" standee from the bank). The payload is a chain of
 * tag-length-value fields ending in a CRC-16/CCITT checksum (tag 63). We show the owner's own QR exactly as issued,
 * so the checksum and the UPI ID inside it are checked before it is ever displayed.
 */
export function emvCrc(payloadWithoutCrcValue: string) {
  let crc = 0xffff;
  for (const ch of payloadWithoutCrcValue) {
    crc ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Top-level EMVCo fields as tag -> value, or null if the payload is not well formed. */
export function parseEmv(payload: string): Record<string, string> | null {
  const out: Record<string, string> = {};
  let i = 0;
  while (i < payload.length) {
    const tag = payload.slice(i, i + 2);
    const len = Number(payload.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(tag) || !Number.isInteger(len) || i + 4 + len > payload.length) return null;
    out[tag] = payload.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return out;
}

/** The UPI ID inside a BharatQR payload (template 26, field 01), if the payload is valid and carries one. */
export function bharatQrUpiId(payload: string): string | null {
  const p = payload.trim();
  if (!/^000201/.test(p) || !/6304[0-9A-F]{4}$/.test(p)) return null;
  if (emvCrc(p.slice(0, -4)) !== p.slice(-4)) return null;
  const top = parseEmv(p);
  if (!top) return null;
  for (const t of ["26", "27", "28", "29", "30", "31"]) {
    const sub = top[t] ? parseEmv(top[t]) : null;
    const vpa = sub?.["01"];
    if (vpa && isValidVpa(vpa)) return vpa;
  }
  return null;
}

/** The merchant category code in a BharatQR payload (field 52), e.g. "5812". */
export function bharatQrMcc(payload: string): string | null {
  const v = parseEmv(payload.trim())?.["52"];
  return v && /^\d{4}$/.test(v) && v !== "0000" ? v : null;
}

/** The bank's transaction reference in a BharatQR payload (template 27, field 01): it maps a payment to the merchant terminal. */
export function bharatQrTxnRef(payload: string): string | null {
  const t = parseEmv(payload.trim())?.["27"];
  const v = t ? parseEmv(t)?.["01"] : undefined;
  return v && /^[A-Za-z0-9]{1,35}$/.test(v) ? v : null;
}

/**
 * The venue's own bank QR with the amount added (field 54) and the checksum recomputed. Every other field (UPI ID,
 * merchant and terminal IDs, the bank reference, name, city) stays exactly as the bank issued it, so the payment is routed
 * the same way as a scan of the printed standee; the guest's app just fills the amount in.
 */
export function bharatQrWithAmount(payload: string, amountPaise: number): string | null {
  const p = payload.trim();
  if (!bharatQrUpiId(p) || !Number.isInteger(amountPaise) || amountPaise <= 0) return null;
  const fields = Object.entries(parseEmv(p) ?? {}).filter(([t]) => t !== "54" && t !== "63");
  fields.push(["54", (amountPaise / 100).toFixed(2)]);
  fields.sort(([a], [b]) => Number(a) - Number(b));
  const body = fields.map(([t, v]) => t + String(v.length).padStart(2, "0") + v).join("") + "6304";
  return body + emvCrc(body);
}

/** The merchant name printed in a BharatQR payload (field 59). */
export function bharatQrName(payload: string): string | null {
  return parseEmv(payload.trim())?.["59"] ?? null;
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
