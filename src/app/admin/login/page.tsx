import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getSignedInUser } from "@/lib/auth/session";

import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function AdminLoginPage() {
  // Already signed in: no reason to ask again.
  const user = await getSignedInUser();
  if (user) redirect("/admin");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="font-heading text-lg font-bold text-ink">
          College Suggester
        </p>
        <h1 className="mt-4 text-xl font-bold">Sign in</h1>
        <p className="mt-1 text-sm text-gray-600">
          For the client&rsquo;s team. Partners have their own sign-in page.
        </p>

        <SignInForm />
      </div>
    </main>
  );
}
