import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/reset-forms";

export const metadata: Metadata = {
  title: "Forgot your password",
  robots: { index: false, follow: false },
};

export default function PartnerForgotPasswordPage() {
  return (
    <AuthShell
      audience="partner"
      title="Forgot your password?"
      intro="Enter the email you sign in with. We will send you a link to choose a new password."
      footer={
        <Link
          href="/partner/login"
          className="font-semibold text-primary-700 hover:underline"
        >
          ← Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
