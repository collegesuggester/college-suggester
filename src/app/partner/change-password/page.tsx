import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { getSignedInUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose your password" };

/** Outside the panel's layout, so a forced change can't loop back to itself. */
export default async function PartnerChangePasswordPage() {
  const user = await getSignedInUser();
  if (!user) redirect("/partner/login");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Choose your password</h1>
        <p className="mt-1 text-sm text-gray-600">
          {user.mustChangePassword
            ? "You signed in with the temporary password from the office. Pick your own to carry on."
            : "Changing it signs you out on every other device."}
        </p>
        <ChangePasswordForm />
      </div>
    </main>
  );
}
