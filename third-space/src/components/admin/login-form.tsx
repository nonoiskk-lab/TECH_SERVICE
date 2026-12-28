"use client";

import { useActionState } from "react";
import { loginAction, passwordLoginAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { PasswordInput } from "@/components/admin/password-input";

/** Everyday login: email + password. First-time setup and password reset happen at /admin/setup. */
export function AdminLoginForm() {
  const [state, action, pending] = useActionState(passwordLoginAction, undefined);

  return (
    <div data-testid="admin-login" className="space-y-3">
      <form action={action} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Email</span>
          <input name="email" type="email" required autoComplete="username" className="ts-input" data-testid="login-email" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Password</span>
          <PasswordInput name="password" autoComplete="current-password" testId="admin-login-password" />
        </label>
        {state?.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
        <button type="submit" disabled={pending} className="ts-btn ts-btn-primary w-full text-sm" data-testid="login-submit">
          {pending ? "…" : "Log in"}
        </button>
      </form>
      <a href="/admin/setup" className="ts-btn w-full text-center text-sm" data-testid="goto-setup">
        Create account
      </a>
      <p className="text-center text-xs text-muted">Already set up but forgot your password? Same link works for that too.</p>

      {/* Temporary fallback while the Resend sending domain isn't verified (emails, setup codes included, fail to send):
          the shared owner password still works, so this isn't locked out behind the one thing that's currently broken. */}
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
              <PasswordInput name="password" autoComplete="current-password" testId="admin-password" />
            </label>
          </ActionForm>
        </div>
      </details>
    </div>
  );
}
