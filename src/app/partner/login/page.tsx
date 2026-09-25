import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignInForm } from "@/components/auth/sign-in-form";
import { getSignedInUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function PartnerLoginPage({
  searchParams,
}: PageProps<"/partner/login">) {
  const { reset } = await searchParams;
  const user = await getSignedInUser();
  if (user?.role === "partner") redirect("/partner");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="font-heading text-lg font-bold text-ink">
          College Suggester
        </p>
        <h1 className="mt-4 text-xl font-bold">Partner sign-in</h1>
        <p className="mt-1 text-sm text-gray-600">
          Use the email and password the office sent you. The first time,
          you&rsquo;ll be asked to choose your own password.
        </p>
        {reset === "1" && (
          <p
            role="status"
            className="text-green-900 mt-4 rounded-md bg-green-50 p-3 text-sm"
          >
            Your password was changed. Sign in with the new one.
          </p>
        )}
        <SignInForm forgotHref="/partner/forgot-password" />
      </div>
    </main>
  );
}
