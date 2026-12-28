"use client";

import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cleanUtr, isValidUtr, UTR_HINTS } from "@/lib/upi";

export type UpiLabels = {
  copyAmount: string;
  upiId: string;
  copy: string;
  copied: string;
  noteHint: string;
  expired: string;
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
  payTo: string;
  leftShort: string;
  scanShort: string;
  payNow: string;
  orApp: string;
  expiryShort: string;
  paidBtn: string;
  proofTitle: string;
  moreWays: string;
  venueQr: string;
  saveQr: string;
  thanksTitle: string;
  thanksText: string;
  thanksMsgSent: string;
  thanksMsgManual: string;
  thanksClose: string;
  confirmedTitle: string;
  confirmedText: string;
  confirmedClose: string;
};

/** A QR code as one SVG path (crisp at any size, no canvas). */
function qrPath(value: string) {
  const m = QRCode.create(value, { errorCorrectionLevel: "M" });
  const n = m.modules.size;
  const quiet = 2;
  const cells: string[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.modules.get(x, y)) cells.push(`M${x + quiet} ${y + quiet}h1v1h-1z`);
  return { d: cells.join(""), size: n + quiet * 2 };
}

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
  /** The owner's printed BharatQR payload, shown exactly as issued (already checked on the server), or null to use `uri`. */
  merchantQr: string | null;
  /** The bank QR with the amount added (all bank fields kept), or null to fall back to the UPI link. */
  amountQr: string | null;
  /** Name the guest's UPI app shows for the payee. */
  payeeName: string;
  guestFirstName: string;
  guestPhone: string;
  /** True when WhatsApp is connected, so the "payment details received" message really goes out now. */
  messageAuto: boolean;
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
  const [thanks, setThanks] = useState(false);
  // The transaction-ID step stays out of the way until the guest says they paid (or comes back from their UPI app).
  const [proof, setProof] = useState(false);
  const launched = useRef(false);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === "visible" && launched.current) setProof(true);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  const thanksRef = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const d = thanksRef.current;
    if (thanks && d && !d.open) {
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    }
  }, [thanks]);

  // Once a transaction ID is sent, staff still have to confirm it by hand — so while this tab sits on the
  // "pending confirmation" screen, poll for that to happen instead of making the guest reload to find out.
  const [confirmed, setConfirmed] = useState(false);
  const confirmedRef = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const d = confirmedRef.current;
    if (confirmed && d && !d.open) {
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    }
  }, [confirmed]);
  useEffect(() => {
    if (!props.submittedUtr || editing || confirmed) return;
    let stopped = false;
    const check = async () => {
      try {
        const r = await fetch(`/api/checkout/upi-status?bookingId=${encodeURIComponent(props.bookingId)}&token=${encodeURIComponent(props.token)}`);
        if (stopped || !r.ok) return;
        const j = (await r.json()) as { status?: string };
        if (j.status === "confirmed") setConfirmed(true);
        else if (j.status && j.status !== "pending_payment") router.refresh(); // released, or some other change: just show the current state
      } catch {
        /* the next tick tries again; nothing to show the guest for one missed check */
      }
    };
    const id = setInterval(check, 8000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [props.submittedUtr, props.bookingId, props.token, editing, confirmed, router]);

  useEffect(() => {
    const end = Date.parse(props.holdUntilIso);
    const tick = () => setLeft((end - Date.now()) / 1000);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [props.holdUntilIso]);
  const expired = left !== null && left <= 0;

  // The main QR is the venue's own bank QR with the exact amount added, so it routes like the printed standee and any
  // UPI app fills the amount in by itself. Without a valid bank QR it is the UPI link (UPI ID + amount).
  const qrValue = props.amountQr ?? props.uri;
  const qr = useMemo(() => qrPath(qrValue), [qrValue]);
  // The venue's printed bank QR (no amount in it), kept under "Other ways to pay" for apps that refuse the link.
  const venueQr = useMemo(() => (props.merchantQr ? qrPath(props.merchantQr) : null), [props.merchantQr]);

  async function saveQr() {
    try {
      const url = await QRCode.toDataURL(qrValue, {
        errorCorrectionLevel: "M",
        width: 900,
        margin: 3,
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = `third-space-upi-${props.bookingId}.png`;
      a.click();
    } catch {
      /* the QR stays on screen; the guest can take a screenshot */
    }
  }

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
        body: JSON.stringify({
          bookingId: props.bookingId,
          token: props.token,
          utr,
        }),
      });
      if (r.ok) {
        setThanks(true);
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
        <p
          id="upi-utr-help"
          className={`mt-1 text-sm ${showInvalid ? "font-semibold text-danger" : "text-muted"}`}
          role={showInvalid ? "alert" : undefined}
          data-testid={showInvalid ? "upi-utr-invalid" : "upi-utr-format"}
        >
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

  const thanksDialog = thanks && (
    <dialog ref={thanksRef} className="ts-modal text-center" aria-labelledby="upi-thanks-title" onClose={() => setThanks(false)} data-testid="upi-thanks">
      <div className="ts-thanks-burst" aria-hidden="true">
        <span className="ts-thanks-emoji" data-testid="upi-thanks-emoji">
          😊
        </span>
      </div>
      <h3 id="upi-thanks-title" className="t-h3 mt-4">
        {l.thanksTitle.replace("{name}", props.guestFirstName)}
      </h3>
      <p className="mt-2 text-sm" data-testid="upi-thanks-text">
        {l.thanksText.replace("{id}", props.bookingId).replace("{amount}", props.amountLabel).replace("{hours}", String(props.verifyHours))}
      </p>
      <p className="mt-2 text-sm font-semibold" data-testid="upi-thanks-message">
        {(props.messageAuto ? l.thanksMsgSent : l.thanksMsgManual).replace("{phone}", props.guestPhone)}
      </p>
      <form method="dialog" className="mt-5">
        <button type="submit" className="ts-btn ts-btn-primary w-full" autoFocus data-testid="upi-thanks-close">
          {l.thanksClose}
        </button>
      </form>
    </dialog>
  );

  const confirmedDialog = confirmed && (
    <dialog
      ref={confirmedRef}
      className="ts-modal text-center"
      aria-labelledby="upi-confirmed-title"
      data-testid="upi-confirmed"
      onClose={() => router.refresh()}
    >
      <div className="ts-success-badge" aria-hidden="true">
        <svg viewBox="0 0 52 52" className="ts-success-icon h-14 w-14" data-testid="upi-confirmed-check">
          <circle cx="26" cy="26" r="23" />
          <path d="M15 27l7.5 7.5L37 18" />
        </svg>
      </div>
      <h3 id="upi-confirmed-title" className="t-h3 mt-4">
        {l.confirmedTitle}
      </h3>
      <p className="mt-2 text-sm" data-testid="upi-confirmed-text">
        {l.confirmedText.replace("{id}", props.bookingId)}
      </p>
      <form method="dialog" className="mt-5">
        <button type="submit" className="ts-btn ts-btn-primary w-full" autoFocus data-testid="upi-confirmed-close">
          {l.confirmedClose}
        </button>
      </form>
    </dialog>
  );

  if (props.submittedUtr && !editing) {
    // Same fragment shape in both views, so the thank-you dialog stays mounted (and open) when the page refreshes into this view.
    return (
      <>
        {thanksDialog}
        {confirmedDialog}
        <div className="mt-6 rounded-2xl border border-line bg-raised p-5" data-testid="upi-pending">
          <h3 className="t-h3">{l.pendingTitle}</h3>
          <p className="mt-2 text-sm font-semibold">{l.pendingNot}</p>
          <p className="mt-2 text-sm" data-testid="upi-pending-text">
            {l.pendingText.replace("{amount}", props.amountLabel).replace("{hours}", String(props.verifyHours)).replace("{delivery}", props.delivery)}
          </p>
          <p className="mt-2 text-sm text-muted">{l.pendingHold.replace("{time}", props.holdUntilLabel)}</p>
          <p className="mt-2 text-sm text-muted">
            UTR:{" "}
            <span className="font-semibold" data-testid="upi-utr-shown">
              {props.submittedUtr}
            </span>
          </p>
          <button type="button" className="ts-btn ts-btn-text mt-2" onClick={() => setEditing(true)}>
            {l.resend}
          </button>
        </div>
      </>
    );
  }

  const launch = () => {
    launched.current = true;
  };
  const appBtn = "flex items-center justify-center whitespace-nowrap rounded-full border-2 border-brand px-1 py-2 text-sm font-semibold text-brand";
  return (
    <>
      {thanksDialog}
      <div className="mt-4 space-y-4" data-testid="upi-pay">
        <div className="ts-paycard text-center">
          <p className="text-sm text-muted" data-testid="upi-payee">
            {l.payTo.replace("{name}", props.payeeName)}
          </p>
          <p className="mt-1 font-heading text-5xl font-extrabold tracking-tight" data-testid="upi-amount">
            {props.amountLabel}
          </p>
          <p className={`ts-timer-pill mt-3 ${left !== null && left < 300 ? "is-low" : ""}`} role="timer" aria-live="off" data-testid="upi-countdown">
            <span className="font-bold tabular-nums" data-testid="upi-time-left">
              {left === null ? "--:--" : clock(left)}
            </span>{" "}
            {l.leftShort}
          </p>
          <a
            href={props.uri}
            onClick={launch}
            className="ts-scan-frame mx-auto mt-5 block w-fit"
            aria-label={l.payNow.replace("{amount}", props.amountLabel)}
            data-testid="upi-qr-link"
          >
            <svg
              role="img"
              aria-label={l.scanShort.replace("{amount}", props.amountLabel)}
              viewBox={`0 0 ${qr.size} ${qr.size}`}
              className="h-60 w-60 rounded-xl bg-white"
              shapeRendering="crispEdges"
              data-testid="upi-qr"
              data-qr-source={props.amountQr ? "bank-amount" : "amount"}
            >
              <path d={qr.d} fill="#000" />
            </svg>
          </a>
          <p className="mt-3 text-sm font-semibold">{l.scanShort.replace("{amount}", props.amountLabel)}</p>
          <a href={props.uri} onClick={launch} className="ts-btn ts-btn-primary mt-4 w-full text-lg" data-testid="upi-open">
            {l.payNow.replace("{amount}", props.amountLabel)}
          </a>
          <p className="mt-3 text-xs text-muted">{l.orApp}</p>
          <div className="mt-2 grid grid-cols-3 gap-2" data-testid="upi-apps">
            <a href={props.appLinks.gpay} onClick={launch} className={appBtn} data-testid="upi-open-gpay">
              Google Pay
            </a>
            <a href={props.appLinks.phonepe} onClick={launch} className={appBtn} data-testid="upi-open-phonepe">
              PhonePe
            </a>
            <a href={props.appLinks.paytm} onClick={launch} className={appBtn} data-testid="upi-open-paytm">
              Paytm
            </a>
          </div>
          <p className="mt-3 text-xs text-muted" data-testid="upi-expiry-rule">
            {l.expiryShort}
          </p>
          {expired && (
            <p role="alert" className="mt-2 text-sm font-semibold text-danger" data-testid="upi-expired">
              {l.expired.replace("{phone}", props.supportPhone)}
            </p>
          )}
        </div>

        {proof ? (
          <div className="ts-paycard" data-testid="upi-proof">
            <h3 className="t-h3">{l.proofTitle}</h3>
            {form}
          </div>
        ) : (
          <button type="button" className="ts-btn ts-btn-ghost w-full" onClick={() => setProof(true)} disabled={expired} data-testid="upi-paid">
            {l.paidBtn}
          </button>
        )}

        <details className="rounded-2xl border border-line p-4 text-sm" data-testid="upi-more">
          <summary className="cursor-pointer font-semibold">{l.moreWays}</summary>
          <div className="mt-3 space-y-3">
            <p>
              {l.upiId}:{" "}
              <strong className="block break-all" data-testid="upi-vpa">
                {props.vpa}
              </strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="ts-btn ts-btn-ghost text-sm" onClick={() => copy("vpa")} data-testid="upi-copy">
                {copied === "vpa" ? l.copied : l.copy}
              </button>
              <button type="button" className="ts-btn ts-btn-ghost text-sm" onClick={() => copy("amount")} data-testid="upi-copy-amount">
                {copied === "amount" ? l.copied : l.copyAmount}
              </button>
              <button type="button" className="ts-btn ts-btn-ghost text-sm" onClick={saveQr} data-testid="upi-save-qr">
                {l.saveQr}
              </button>
            </div>
            <p className="text-muted">{l.noteHint.replace("{note}", props.note)}</p>
            {venueQr && (
              <figure className="text-center">
                <svg
                  role="img"
                  aria-label={l.venueQr}
                  viewBox={`0 0 ${venueQr.size} ${venueQr.size}`}
                  className="mx-auto h-44 w-44 rounded-xl bg-white"
                  shapeRendering="crispEdges"
                  data-testid="upi-venue-qr"
                >
                  <path d={venueQr.d} fill="#000" />
                </svg>
                <figcaption className="mt-1 text-muted">{l.venueQr}</figcaption>
              </figure>
            )}
          </div>
        </details>
      </div>
    </>
  );
}
