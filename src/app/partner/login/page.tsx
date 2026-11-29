import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { FormAlert } from "@/components/auth/auth-fields";
import { AuthShell } from "@/components/auth/auth-shell";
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
    <AuthShell
      audience="partner"
      title="Partner sign-in"
      intro="Use the email and password the office sent you."
      footer={
        <>
          Not a partner yet?{" "}
          {/* The public site (another root layout: a full page load). */}
          <Link
            href={{ pathname: "/join-as-partner" }}
            className="font-semibold text-primary-700 hover:underline"
          >
            Join as Partner →
          </Link>
        </>
      }
    >
      {reset === "1" ? (
        <FormAlert tone="success" className="mt-6">
          Your password was changed. Sign in with the new one.
        </FormAlert>
      ) : (
        <FormAlert tone="info" className="mt-6">
          First time here? You&rsquo;ll be asked to choose your own password
          after signing in.
        </FormAlert>
      )}
      <SignInForm forgotHref="/partner/forgot-password" />
    </AuthShell>
  );
}
