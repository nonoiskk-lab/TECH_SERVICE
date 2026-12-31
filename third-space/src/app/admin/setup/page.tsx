import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminEnabled, currentStaff } from "@/server/admin/auth";
import { AdminSetupForm } from "@/components/admin/setup-form";
import { Wordmark } from "@/components/site-header";

export const metadata: Metadata = { title: "Create account or reset password | THIRD SPACE", robots: { index: false, follow: false } };

export default async function SetupPage() {
  if (await currentStaff()) redirect("/admin");
  return (
    <div className="theme-light theme-light-root min-h-dvh">
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <Wordmark className="mb-6" size="h-28 w-28" />
      <h1 className="mb-1 text-center text-lg font-semibold">Create account or reset password</h1>
      <p className="mb-3 text-center text-xs text-muted">Already have an account? This resets your password - it will not make a second one.</p>
      {adminEnabled() ? <AdminSetupForm /> : <p className="ts-card p-4 text-sm text-muted">The admin panel is off. Set AUTH_SECRET on the server.</p>}
    </main>
    </div>
  );
}
