import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { homePathFor } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/sign-in-action";

/**
 * The Partner Panel shell. Partners only: staff have their own panel, and a
 * student signs in to theirs in Phase 2.
 */
export default async function PartnerPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSignedInUser();
  if (!user) redirect("/partner/login");
  if (user.role !== "partner") redirect(homePathFor(user.role) as Route);
  if (user.mustChangePassword) redirect("/partner/change-password");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center gap-3 px-4">
          <Link href="/partner" className="font-heading font-bold text-ink">
            College Suggester
          </Link>
          <span className="text-sm text-gray-500">Partner Panel</span>
          <div className="ms-auto flex items-center gap-3 text-sm">
            <span className="text-gray-600">{user.name}</span>
            <Link
              href="/partner/change-password"
              className="inline-flex min-h-11 items-center rounded-md px-3 font-medium text-gray-700 hover:bg-gray-100"
            >
              Password
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center rounded-md px-3 font-medium text-primary-700 hover:bg-primary-50"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
