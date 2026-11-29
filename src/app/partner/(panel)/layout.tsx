import { KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { LogoImage } from "@/components/layout/wordmark";
import { Avatar } from "@/components/ui/avatar";
import { homePathFor } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { countWaiting } from "@/lib/support/tickets";
import { signOut } from "@/lib/auth/sign-in-action";

import { PartnerNav } from "./partner-nav";

/**
 * The Partner Panel shell. Partners only: staff have their own panel, and a
 * student signs in to theirs in Phase 2.
 *
 * Look: a light, sticky header with the brand, the two sections as tabs and
 * the partner's account; the tabs drop to their own row on phones.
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
  // Questions from their students still waiting for an answer.
  const waiting = await countWaiting(user);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-gray-200/80 bg-white/90 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="h-1 bg-linear-to-r from-primary-700 via-primary-500 to-gold-400"
        />
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
          <Link href="/partner" className="flex items-center gap-2.5">
            <LogoImage className="h-9 sm:h-10" />
            <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700 ring-1 ring-primary-100">
              Partner Panel
            </span>
          </Link>

          <div className="order-last w-full sm:order-none sm:w-auto">
            <PartnerNav waiting={waiting} />
          </div>

          <div className="ms-auto flex items-center gap-1 text-sm">
            <Avatar name={user.name} className="size-8 ring-gray-100" />
            <span className="ms-1 me-1 hidden max-w-40 truncate font-medium text-ink sm:inline">
              {user.name}
            </span>
            <Link
              href="/partner/change-password"
              title="Change password"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-ink"
            >
              <KeyRound aria-hidden="true" className="size-4" />
              <span className="max-sm:sr-only">Password</span>
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 font-medium text-primary-700 transition-colors hover:bg-primary-50"
              >
                <LogOut aria-hidden="true" className="size-4" />
                <span className="max-sm:sr-only">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
