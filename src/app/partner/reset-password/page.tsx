import type { Metadata } from "next";
import Link from "next/link";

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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="font-heading text-lg font-bold text-ink">
          College Suggester
        </p>
        <h1 className="mt-4 text-xl font-bold">Choose a new password</h1>
        {usable ? (
          <>
            <p className="mt-1 text-sm text-gray-600">
              Saving it signs you out on every other device.
            </p>
            <ResetPasswordForm token={value} />
          </>
        ) : (
          <>
            <p
              role="alert"
              className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700"
            >
              This link doesn&rsquo;t work any more. It may have been used, or
              it is more than an hour old.
            </p>
            <p className="mt-4 text-sm">
              <Link
                href="/partner/forgot-password"
                className="font-medium text-primary-700"
              >
                Ask for a new link
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
