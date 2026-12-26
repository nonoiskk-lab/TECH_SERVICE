import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminEnabled, currentStaff } from "@/server/admin/auth";
import { AdminLoginForm } from "@/components/admin/login-form";
import { Wordmark } from "@/components/site-header";

export const metadata: Metadata = { title: "Admin login | THIRD SPACE", robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await currentStaff()) redirect("/admin");
  return (
    <div className="theme-light theme-light-root min-h-dvh">
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <Wordmark className="mb-6" size="h-28 w-28" />
      {adminEnabled() ? <AdminLoginForm /> : <p className="ts-card p-4 text-sm text-muted">The admin panel is off. Set AUTH_SECRET on the server.</p>}
    </main>
    </div>
  );
}
