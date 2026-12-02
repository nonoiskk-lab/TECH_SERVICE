"use client";

import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export type UpiLabels = {
  step1: string;
  scan: string;
  openApp: string;
  upiId: string;
  copy: string;
  copied: string;
  noteHint: string;
  step2: string;
  help: string;
  inputLabel: string;
  submit: string;
  sending: string;
  errInvalid: string;
  errUsed: string;
  errExpired: string;
  errGeneric: string;
  waiting: string;
  pendingTitle: string;
  pendingText: string;
  resend: string;
};

/**
 * UPI mode on the confirmation page: QR code (the standard UPI payment link, amount and note filled in), the UPI ID with a copy button,
 * and a form for the UPI transaction ID. Submitting the ID does not confirm the booking; staff confirm when the money has arrived.
 */
export function UpiPay(props: {
  bookingId: string;
  token: string;
  uri: string;
  vpa: string;
  amountLabel: string;
  amountPaise: number;
  note: string;
  holdUntil: string;
  submittedUtr: string | null;
  labels: UpiLabels;
}) {
  const { labels: l } = props;
  const router = useRouter();
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);

  const qr = useMemo(() => {
    const m = QRCode.create(props.uri, { errorCorrectionLevel: "M" });
    const n = m.modules.size;
    const quiet = 2;
    const cells: string[] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.modules.get(x, y)) cells.push(`M${x + quiet} ${y + quiet}h1v1h-1z`);
    return { d: cells.join(""), size: n + quiet * 2 };
  }, [props.uri]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.vpa);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the ID is shown in text; the guest can select it */
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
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
        router.refresh();
        return;
      }
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setError(j.error === "UTR_INVALID" ? l.errInvalid : j.error === "UTR_USED" ? l.errUsed : j.error === "HOLD_EXPIRED" ? l.errExpired : l.errGeneric);
    } catch {
      setError(l.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <form onSubmit={submit} className="mt-3 space-y-3" data-testid="upi-form">
      <div>
        <label htmlFor="upi-utr" className="text-sm font-semibold">
          {l.inputLabel}
        </label>
        <input
          id="upi-utr"
          className="ts-input mt-1 w-full"
          value={utr}
          onChange={(e) => setUtr(e.target.value)}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          required
          data-testid="upi-utr"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger" data-testid="upi-error">
          {error}
        </p>
      )}
      <button type="submit" className="ts-btn ts-btn-primary w-full" disabled={busy || utr.trim().length < 8} data-testid="upi-submit">
        {busy ? l.sending : l.submit}
      </button>
    </form>
  );

  if (props.submittedUtr && !editing) {
    return (
      <div className="mt-6 rounded-2xl border border-line bg-raised p-5" data-testid="upi-pending">
        <h2 className="t-h3">{l.pendingTitle}</h2>
        <p className="mt-2 text-sm">{l.pendingText.replace("{amount}", props.amountLabel).replace("{time}", props.holdUntil)}</p>
        <p className="mt-2 text-sm text-muted">
          UTR: <span className="font-semibold" data-testid="upi-utr-shown">{props.submittedUtr}</span>
        </p>
        <button type="button" className="ts-btn ts-btn-text mt-2" onClick={() => setEditing(true)}>
          {l.resend}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5" data-testid="upi-pay">
      <div className="rounded-2xl border border-line bg-raised p-5">
        <h2 className="t-h3">{l.step1.replace("{amount}", props.amountLabel)}</h2>
        <div className="mt-4 flex flex-col items-center gap-3 text-center sm:flex-row sm:items-start sm:text-left">
          <svg role="img" aria-label={l.scan} viewBox={`0 0 ${qr.size} ${qr.size}`} className="h-52 w-52 shrink-0 rounded-xl bg-white" shapeRendering="crispEdges" data-testid="upi-qr">
            <path d={qr.d} fill="#1c1410" />
          </svg>
          <div className="space-y-2 text-sm">
            <p>{l.scan}</p>
            <p>
              {l.upiId}: <strong className="break-all" data-testid="upi-vpa">{props.vpa}</strong>
            </p>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" className="ts-btn ts-btn-ghost" onClick={copy}>
                {copied ? l.copied : l.copy}
              </button>
              <a href={props.uri} className="ts-btn ts-btn-primary" data-testid="upi-open">
                {l.openApp}
              </a>
            </div>
            <p className="text-muted">{l.noteHint.replace("{note}", props.note)}</p>
            <p className="text-muted" data-testid="upi-waiting">
              {l.waiting.replace("{time}", props.holdUntil)}
            </p>
          </div>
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

