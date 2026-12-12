"use client";

import { useId, useState } from "react";
import { recordingConsent, type Locale } from "@/config/site";
import { DECLARATION_CLOSING, DECLARATION_INTRO, DECLARATION_POINTS, DECLARATION_TITLE, POLICY_DOCS, POLICY_PACK_VERSION, SIMPLE_TERMS } from "@/config/policies";
import { tl, type Dict } from "@/i18n";

/**
 * One acceptance box for the whole booking terms (declaration, venue rules, cancellation policy and, for studio
 * services, recording consent), with "Read more" opening the same terms in simple words plus the exact legal wording.
 * Optional consents (promotion, marketing) are deliberately NOT part of this box: they may never be bundled with
 * the mandatory terms, so the booking sends them as "no".
 * The open/closed state lives here so toggling it does not re-render the whole booking flow.
 */
export function TermsConsent(props: {
  t: Dict;
  locale: Locale;
  checked: boolean;
  onChange: (v: boolean) => void;
  needsRecording: boolean;
  addendum: { title: string; path: string } | null;
  /** Cancellation tiers to repeat in the panel; null when nothing is paid online. */
  refunds: { label: string; percent: number }[] | null;
}) {
  const { t, locale } = props;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const h = "text-sm font-semibold";
  return (
    <div className="space-y-2" data-testid="terms">
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--ts-accent)]"
          checked={props.checked}
          onChange={(e) => props.onChange(e.target.checked)}
          data-testid="consent-terms"
          required
        />
        <span className="text-sm font-semibold">
          {t.book.termsAgree}
          {props.needsRecording && <> {t.book.termsAgreeRecording}</>}
        </span>
      </label>
      <button
        type="button"
        className="ml-8 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        data-testid="terms-read-more"
      >
        <span className="underline underline-offset-4">{open ? t.book.termsReadLess : t.book.termsReadMore}</span>
        <span aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {open && (
        <div id={panelId} className="space-y-4 rounded-xl border border-line bg-raised p-4 text-sm" data-testid="terms-panel">
          <h4 className="font-bold">{t.book.termsTitle}</h4>
          {SIMPLE_TERMS.map((s) => (
            <section key={s.title.en}>
              <h5 className={h}>{tl(s.title, locale)}</h5>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {s.points.map((p) => (
                  <li key={p.en}>{tl(p, locale)}</li>
                ))}
              </ul>
            </section>
          ))}
          {props.refunds && (
            <section>
              <h5 className={h}>{t.book.refundTitle}</h5>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {props.refunds.map((r) => (
                  <li key={r.label}>
                    {r.label}: <strong>{r.percent}%</strong>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {props.needsRecording && (
            <section>
              <h5 className={h}>{t.book.termsRecordingTitle}</h5>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {recordingConsent.points.map((p) => (
                  <li key={p.en}>{tl(p, locale)}</li>
                ))}
              </ul>
            </section>
          )}
          <details className="rounded-lg border border-line bg-bg p-3" data-testid="declaration">
            <summary className="min-h-11 cursor-pointer content-center font-semibold">{t.book.termsLegalTitle}</summary>
            <div className="mt-2 space-y-2 text-xs">
              <p className="font-bold">{DECLARATION_TITLE}</p>
              <p>{DECLARATION_INTRO}</p>
              <ol className="list-decimal space-y-1 pl-5">
                {DECLARATION_POINTS.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
              <p className="font-semibold">{DECLARATION_CLOSING}</p>
              {locale === "hi" && <p className="text-faint">{t.book.declarationHi}</p>}
            </div>
          </details>
          <p>
            {t.book.readFull}{" "}
            <a href={POLICY_DOCS.safety.path} target="_blank" rel="noopener" className="font-semibold text-accent underline underline-offset-4" data-testid="link-safety">
              {POLICY_DOCS.safety.title}
            </a>
            {props.addendum && (
              <>
                {" · "}
                <a href={props.addendum.path} target="_blank" rel="noopener" className="font-semibold text-accent underline underline-offset-4" data-testid="link-addendum">
                  {props.addendum.title}
                </a>
              </>
            )}{" "}
            <span className="text-faint">(v{POLICY_PACK_VERSION})</span>
          </p>
        </div>
      )}
    </div>
  );
}
