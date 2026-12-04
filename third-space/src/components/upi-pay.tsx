"use client";

import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { cleanUtr, isValidUtr, UTR_HINTS } from "@/lib/upi";

export type UpiLabels = {
  onlyUpi: string;
  step1: string;
  amountTitle: string;
  copyAmount: string;
  scan: string;
  openApp: string;
  openWith: string;
  upiId: string;
  copy: string;
  copied: string;
  noteHint: string;
  timeLeft: string;
  expiryRule: string;
  expired: string;
  step2: string;
  help: string;
  hintsTitle: string;
  inputLabel: string;
  utrFormat: string;
  submit: string;
  sending: string;
  errInvalid: string;
  errUsed: string;
  errExpired: string;
  errNotWaiting: string;
  errLimit: string;
  errGeneric: string;
  pendingTitle: string;
  pendingNot: string;
  pendingText: string;
  pendingHold: string;
  resend: string;
};

/** Seconds as mm:ss (or h:mm:ss when over an hour). */
export function clock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * UPI mode on the confirmation page. Step 1: pay (QR code, app buttons, UPI ID, exact amount, live countdown and what happens when
 * it runs out). Step 2: send the UPI transaction ID. Sending it does NOT confirm the booking: staff confirm once the money is seen,
 * so after sending the page says "pending confirmation", never "paid" or "confirmed".
 */
export function UpiPay(props: {
  bookingId: string;
  token: string;
  uri: string;
  appLinks: { gpay: string; phonepe: string; paytm: string };
  vpa: string;
  amountLabel: string;
  amountPaise: number;
  note: string;
  /** ISO time the slot hold ends (the pay window before a transaction ID is sent, the verify window after). */
  holdUntilIso: string;
  holdUntilLabel: string;
  verifyHours: number;
  /** What we can truthfully promise about messages, decided on the server from the connected providers. */
  delivery: string;
  supportPhone: string;
  submittedUtr: string | null;
  labels: UpiLabels;
}) {
  const { labels: l } = props;
  const router = useRouter();
  const [utr, setUtr] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"" | "vpa" | "amount">("");
  const [editing, setEditing] = useState(false);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const end = Date.parse(props.holdUntilIso);
    const tick = () => setLeft((end - Date.now()) / 1000);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [props.holdUntilIso]);
  const expired = left !== null && left <= 0;

  const qr = useMemo(() => {
    const m = QRCode.create(props.uri, { errorCorrectionLevel: "M" });
    const n = m.modules.size;
    const quiet = 2;
    const cells: string[] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.modules.get(x, y)) cells.push(`M${x + quiet} ${y + quiet}h1v1h-1z`);
    return { d: cells.join(""), size: n + quiet * 2 };
  }, [props.uri]);

  async function copy(what: "vpa" | "amount") {
    try {
      await navigator.clipboard.writeText(what === "vpa" ? props.vpa : (props.amountPaise / 100).toFixed(2));
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      /* the value is shown as text; the guest can select it */
    }
  }

  const utrOk = isValidUtr(utr);
  // Wrong characters or too many are flagged at once; "too short" waits until the guest leaves the field (or tries to send).
  const clearlyWrong = /[^A-Za-z0-9\s]/.test(utr) || cleanUtr(utr).length > 30;
  const showInvalid = utr.trim().length > 0 && !utrOk && (touched || clearlyWrong);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!utrOk) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/checkout/upi-proof", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bookingId: props.bookingId, token: props.token, utr }),
      });
      if (r.ok) {
        setEditing(false);
        setUtr("");
        setTouched(false);
        router.refresh();
        return;
      }
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      const byCode: Record<string, string> = {
        UTR_INVALID: l.errInvalid,
        UTR_USED: l.errUsed,
        HOLD_EXPIRED: l.errExpired,
        NOT_WAITING_FOR_PAYMENT: l.errNotWaiting,
        UPI_PENDING_LIMIT: l.errLimit.replace("{phone}", props.supportPhone),
      };
      setError(byCode[j.error ?? ""] ?? l.errGeneric);
    } catch {
      setError(l.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <form onSubmit={submit} className="mt-3 space-y-3" data-testid="upi-form" noValidate>
      <div>
        <label htmlFor="upi-utr" className="text-sm font-semibold">
          {l.inputLabel}
        </label>
        <input
          id="upi-utr"
          className="ts-input mt-1 w-full"
          value={utr}
          onChange={(e) => setUtr(e.target.value)}
          onBlur={() => setTouched(true)}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          aria-invalid={showInvalid}
          aria-describedby="upi-utr-help"
          data-testid="upi-utr"
        />
        <p id="upi-utr-help" className={`mt-1 text-sm ${showInvalid ? "font-semibold text-danger" : "text-muted"}`} role={showInvalid ? "alert" : undefined} data-testid={showInvalid ? "upi-utr-invalid" : "upi-utr-format"}>
          {showInvalid ? l.errInvalid : l.utrFormat}
        </p>
      </div>
      <details className="rounded-xl border border-line p-3 text-sm" data-testid="upi-hints">
        <summary className="cursor-pointer font-semibold">{l.hintsTitle}</summary>
        <ul className="mt-2 space-y-1">
          {UTR_HINTS.map((h) => (
            <li key={h.app}>
              <strong>{h.app}:</strong> {h.where}
            </li>
          ))}
        </ul>
      </details>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger" data-testid="upi-error">
          {error}
        </p>
      )}
      <button type="submit" className="ts-btn ts-btn-primary w-full" disabled={busy || expired || !utrOk} data-testid="upi-submit">
        {busy ? l.sending : l.submit}
      </button>
    </form>
  );

  if (props.submittedUtr && !editing) {
    return (
      <div className="mt-6 rounded-2xl border border-line bg-raised p-5" data-testid="upi-pending">
        <h2 className="t-h3">{l.pendingTitle}</h2>
        <p className="mt-2 text-sm font-semibold">{l.pendingNot}</p>
        <p className="mt-2 text-sm" data-testid="upi-pending-text">
          {l.pendingText.replace("{amount}", props.amountLabel).replace("{hours}", String(props.verifyHours)).replace("{delivery}", props.delivery)}
        </p>
        <p className="mt-2 text-sm text-muted">{l.pendingHold.replace("{time}", props.holdUntilLabel)}</p>
        <p className="mt-2 text-sm text-muted">
          UTR: <span className="font-semibold" data-testid="upi-utr-shown">{props.submittedUtr}</span>
        </p>
        <button type="button" className="ts-btn ts-btn-text mt-2" onClick={() => setEditing(true)}>
          {l.resend}
        </button>
      </div>
    );
  }

  const appBtn = "ts-btn ts-btn-ghost text-sm";
  return (
    <div className="mt-6 space-y-5" data-testid="upi-pay">
      <p className="rounded-xl border border-line bg-raised p-3 text-sm font-semibold" data-testid="upi-only-notice">
        {l.onlyUpi}
      </p>
      <div className="rounded-2xl border border-line bg-raised p-5">
        <h2 className="t-h3">{l.step1.replace("{amount}", props.amountLabel)}</h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-3">
          <div>
            <p className="text-sm text-muted">{l.amountTitle}</p>
            <p className="text-3xl font-extrabold" data-testid="upi-amount">
              {props.amountLabel}
            </p>
          </div>
          <button type="button" className="ts-btn ts-btn-ghost text-sm" onClick={() => copy("amount")} data-testid="upi-copy-amount">
            {copied === "amount" ? l.copied : l.copyAmount}
          </button>
        </div>
        <div className="mt-4 flex flex-col items-center gap-3 text-center sm:flex-row sm:items-start sm:text-left">
          <svg role="img" aria-label={l.scan} viewBox={`0 0 ${qr.size} ${qr.size}`} className="h-52 w-52 shrink-0 rounded-xl bg-white" shapeRendering="crispEdges" data-testid="upi-qr">
            <path d={qr.d} fill="var(--p-ink)" />
          </svg>
          <div className="space-y-2 text-sm">
            <p>{l.scan}</p>
            <p>
              {l.upiId}: <strong className="break-all" data-testid="upi-vpa">{props.vpa}</strong>
            </p>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" className="ts-btn ts-btn-ghost" onClick={() => copy("vpa")} data-testid="upi-copy">
                {copied === "vpa" ? l.copied : l.copy}
              </button>
              <a href={props.uri} className="ts-btn ts-btn-primary" data-testid="upi-open">
                {l.openApp}
              </a>
            </div>
            <p className="text-muted">{l.openWith}</p>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start" data-testid="upi-apps">
              <a href={props.appLinks.gpay} className={appBtn} data-testid="upi-open-gpay">
                Google Pay
              </a>
              <a href={props.appLinks.phonepe} className={appBtn} data-testid="upi-open-phonepe">
                PhonePe
              </a>
              <a href={props.appLinks.paytm} className={appBtn} data-testid="upi-open-paytm">
                Paytm
              </a>
            </div>
            <p className="text-muted">{l.noteHint.replace("{note}", props.note)}</p>
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-line bg-white p-3 text-sm" role="timer" aria-live="off" data-testid="upi-countdown">
          <p>
            {l.timeLeft}:{" "}
            <strong className={left !== null && left < 300 ? "text-danger" : ""} data-testid="upi-time-left">
              {left === null ? "--:--" : clock(left)}
            </strong>{" "}
            <span className="text-muted">({props.holdUntilLabel})</span>
          </p>
          <p className="mt-1 text-muted" data-testid="upi-expiry-rule">
            {l.expiryRule}
          </p>
          {expired && (
            <p role="alert" className="mt-2 font-semibold text-danger" data-testid="upi-expired">
              {l.expired.replace("{phone}", props.supportPhone)}
            </p>
          )}
        </div>
      </div>
      <div className="rounded-2xl border border-line p-5">
        <h2 className="t-h3">{l.step2}</h2>
        <p className="mt-1 text-sm text-muted">{l.help}</p>
        {form}
      </div>
    </div>
  );
}
