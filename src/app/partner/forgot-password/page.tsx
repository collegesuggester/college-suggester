import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/components/auth/reset-forms";

export const metadata: Metadata = {
  title: "Forgot your password",
  robots: { index: false, follow: false },
};

export default function PartnerForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="font-heading text-lg font-bold text-ink">
          College Suggester
        </p>
        <h1 className="mt-4 text-xl font-bold">Forgot your password?</h1>
        <p className="mt-1 text-sm text-gray-600">
          Enter the email you sign in with. We will send you a link to choose a
          new password.
        </p>
        <ForgotPasswordForm />
        <p className="mt-6 text-sm">
          <Link href="/partner/login" className="font-medium text-primary-700">
            ← Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
