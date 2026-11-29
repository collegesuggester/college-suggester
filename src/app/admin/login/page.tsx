import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { getSignedInUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function AdminLoginPage() {
  // Already signed in: no reason to ask again.
  const user = await getSignedInUser();
  if (user) redirect("/admin");

  return (
    <AuthShell
      audience="staff"
      title="Welcome back"
      intro="Sign in to the College Suggester office. For the client’s team only."
      footer={
        <>
          Are you a partner?{" "}
          <Link
            href="/partner/login"
            className="font-semibold text-primary-700 hover:underline"
          >
            Partner sign-in →
          </Link>
        </>
      }
    >
      <SignInForm />
    </AuthShell>
  );
}
