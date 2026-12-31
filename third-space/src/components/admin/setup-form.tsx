"use client";

import { useActionState, useState } from "react";
import { confirmSetupAction, requestSetupCodeAction } from "@/server/admin/actions";
import { PasswordInput } from "@/components/password-input";

/** First-time account setup and password reset: email, then a one-time code + a new password. */
export function AdminSetupForm() {
  const [email, setEmail] = useState("");
  const [backToEmail, setBackToEmail] = useState(false);
  const [sendState, sendAction, sendPending] = useActionState(requestSetupCodeAction, undefined);
  const [confirmState, confirmAction, confirmPending] = useActionState(confirmSetupAction, undefined);
  const showConfirm = !!sendState?.ok && !backToEmail;

  return (
    <div data-testid="admin-setup" className="space-y-3">
      {!showConfirm ? (
        <form action={sendAction} onSubmit={() => setBackToEmail(false)} className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">Email</span>
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              className="ts-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="setup-email"
            />
          </label>
          {sendState?.error && (
            <p role="alert" className="text-sm text-danger">
              {sendState.error}
            </p>
          )}
          <button type="submit" disabled={sendPending} className="ts-btn ts-btn-primary w-full text-sm" data-testid="setup-send-code">
            {sendPending ? "…" : "Send code"}
          </button>
        </form>
      ) : (
        <form action={confirmAction} className="space-y-3">
          <input type="hidden" name="email" value={email} />
          <p className="text-sm text-muted">{sendState.ok}</p>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">6-digit code</span>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" required className="ts-input" data-testid="setup-code" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">New password (10+ characters)</span>
            <PasswordInput name="password" autoComplete="new-password" minLength={10} testId="setup-password" />
          </label>
          {confirmState?.error && (
            <p role="alert" className="text-sm text-danger">
              {confirmState.error}
            </p>
          )}
          <button type="submit" disabled={confirmPending} className="ts-btn ts-btn-primary w-full text-sm" data-testid="setup-confirm">
            {confirmPending ? "…" : "Set password & log in"}
          </button>
          <button type="button" className="ts-btn ts-btn-ghost w-full text-sm" onClick={() => setBackToEmail(true)}>
            Use a different email
          </button>
          <p className="text-center text-xs text-muted">
            Code not arriving?{" "}
            <a href="/admin/login" className="underline">
              Log in with the owner password instead
            </a>
            .
          </p>
        </form>
      )}
      <a href="/admin/login" className="block text-center text-sm text-muted underline">
        Back to login
      </a>
    </div>
  );
}
