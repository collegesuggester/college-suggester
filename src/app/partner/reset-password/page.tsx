import type { Metadata } from "next";
import Link from "next/link";

import { FormAlert } from "@/components/auth/auth-fields";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-forms";
import { hashSessionToken } from "@/lib/auth/session-token";
import { isResetUsable, looksLikeResetToken } from "@/lib/auth/reset-token";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
  // The link carries a secret: never let it travel in a Referer header.
  referrer: "no-referrer",
};

/** The page an emailed reset link opens. Checked here and again on save. */
export default async function PartnerResetPasswordPage({
  searchParams,
}: PageProps<"/partner/reset-password">) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";

  let usable = false;
  if (looksLikeResetToken(value)) {
    const stored = await db.passwordResetToken.findUnique({
      where: { tokenHash: hashSessionToken(value) },
      select: { expiresAt: true, usedAt: true },
    });
    usable = stored !== null && isResetUsable(stored);
  }

  return (
    <AuthShell
      audience="partner"
      title="Choose a new password"
      intro={
        usable ? "Saving it signs you out on every other device." : undefined
      }
      footer={
        <Link
          href="/partner/login"
          className="font-semibold text-primary-700 hover:underline"
        >
          ← Back to sign in
        </Link>
      }
    >
      {usable ? (
        <ResetPasswordForm token={value} />
      ) : (
        <div className="mt-6 grid gap-4">
          <FormAlert>
            This link doesn&rsquo;t work any more. It may have been used, or it
            is more than an hour old.
          </FormAlert>
          <Link
            href="/partner/forgot-password"
            className="inline-flex min-h-12 items-center justify-center rounded-lg bg-primary-700 px-6 font-semibold text-white shadow-glow transition-colors hover:bg-primary-800"
          >
            Ask for a new link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
