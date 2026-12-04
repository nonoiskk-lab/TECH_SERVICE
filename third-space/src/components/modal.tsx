"use client";

import { useRef } from "react";

/**
 * Modal (native <dialog>): the browser traps focus and closes on Escape; the opener gets focus back.
 * `trigger` is the button label; the dialog has a visible title and a Close button (never an icon-only close).
 */
export function ModalDialog({ trigger, title, closeLabel, children }: { trigger: string; title: string; closeLabel: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="ts-btn ts-btn-ghost" onClick={() => ref.current?.showModal()} data-testid="modal-open">
        {trigger}
      </button>
      <dialog ref={ref} className="ts-modal" aria-labelledby="ts-modal-title" data-testid="modal">
        <h2 id="ts-modal-title" className="text-[length:var(--fs-heading)]">
          {title}
        </h2>
        <div className="mt-3 text-muted">{children}</div>
        <form method="dialog" className="mt-6 flex justify-end">
          <button className="ts-btn ts-btn-primary" data-testid="modal-close">
            {closeLabel}
          </button>
        </form>
      </dialog>
    </>
  );
}
