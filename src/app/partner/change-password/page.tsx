import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { getSignedInUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose your password" };

/** Outside the panel's layout, so a forced change can't loop back to itself. */
export default async function PartnerChangePasswordPage() {
  const user = await getSignedInUser();
  if (!user) redirect("/partner/login");

  return (
    <AuthShell
      audience="partner"
      title="Choose your password"
      intro={
        user.mustChangePassword
          ? "You signed in with the temporary password from the office. Pick your own to carry on."
          : "Changing it signs you out on every other device."
      }
    >
      <ChangePasswordForm />
    </AuthShell>
  );
}
