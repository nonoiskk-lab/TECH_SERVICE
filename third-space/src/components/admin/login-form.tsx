"use client";

import { useActionState, useState } from "react";
import { loginAction, requestLoginCodeAction, verifyLoginCodeAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";

/** Email, then the one-time code sent to it. No name or password field: see actions.ts for why. */
export function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [backToEmail, setBackToEmail] = useState(false);
  const [sendState, sendAction, sendPending] = useActionState(requestLoginCodeAction, undefined);
  const [verifyState, verifyAction, verifyPending] = useActionState(verifyLoginCodeAction, undefined);
  const showCode = !!sendState?.ok && !backToEmail;

  return (
    <div data-testid="admin-login" className="space-y-3">
      {!showCode ? (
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
              data-testid="login-email"
            />
          </label>
          {sendState?.error && (
            <p role="alert" className="text-sm text-danger">
              {sendState.error}
            </p>
          )}
          <button type="submit" disabled={sendPending} className="ts-btn ts-btn-primary w-full text-sm" data-testid="login-send-code">
            {sendPending ? "…" : "Send code"}
          </button>
        </form>
      ) : (
        <form action={verifyAction} className="space-y-3">
          <input type="hidden" name="email" value={email} />
          <p className="text-sm text-muted">{sendState.ok}</p>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">6-digit code</span>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" required className="ts-input" data-testid="login-code" />
          </label>
          {verifyState?.error && (
            <p role="alert" className="text-sm text-danger">
              {verifyState.error}
            </p>
          )}
          <button type="submit" disabled={verifyPending} className="ts-btn ts-btn-primary w-full text-sm" data-testid="login-verify-code">
            {verifyPending ? "…" : "Verify & log in"}
          </button>
          <button type="button" className="ts-btn ts-btn-ghost w-full text-sm" onClick={() => setBackToEmail(true)}>
            Use a different email
          </button>
        </form>
      )}

      {/* Temporary fallback while the Resend sending domain isn't verified (emails, OTP included, fail to send):
          the owner password still works, so this isn't locked out behind the one thing that's currently broken. */}
      <details className="pt-2">
        <summary className="cursor-pointer text-sm text-muted">Code not arriving? Use the owner password</summary>
        <div className="mt-3">
          <ActionForm action={loginAction} submit="Log in with password" testId="admin-password-login">
            <label className="block">
              <span className="mb-1 block text-sm text-muted">Name or email</span>
              <input name="name" className="ts-input" autoComplete="username" required data-testid="admin-name" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted">Password</span>
              <input name="password" type="password" className="ts-input" autoComplete="current-password" required data-testid="admin-password" />
            </label>
          </ActionForm>
        </div>
      </details>
    </div>
  );
}
