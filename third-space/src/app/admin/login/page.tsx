import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminEnabled, currentStaff } from "@/server/admin/auth";
import { loginAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Wordmark } from "@/components/site-header";

export const metadata: Metadata = { title: "Admin login | THIRD SPACE", robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await currentStaff()) redirect("/admin");
  return (
    <div className="theme-light theme-light-root min-h-dvh">
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <Wordmark className="mb-6" size="h-28 w-28" />
      {adminEnabled() ? (
        <ActionForm action={loginAction} submit="Log in" testId="admin-login">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">Email (or your name with the owner password)</span>
            <input name="name" className="ts-input" autoComplete="username" required data-testid="admin-name" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">Password</span>
            <input name="password" type="password" className="ts-input" autoComplete="current-password" required data-testid="admin-password" />
          </label>
        </ActionForm>
      ) : (
        <p className="ts-card p-4 text-sm text-muted">The admin panel is off. Set AUTH_SECRET (and ADMIN_PASSWORD for the first owner login) on the server.</p>
      )}
    </main>
    </div>
  );
}
