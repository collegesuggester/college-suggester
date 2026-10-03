import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { signOut } from "@/lib/auth/sign-in-action";
import { can, homePathFor, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";

/**
 * The signed-in shell.
 *
 * Every page inside this folder is behind it, so there is one place that
 * decides whether someone is allowed in — a page can't be added later and
 * accidentally left open. The check runs on the server on every request, not
 * once at sign-in.
 */
export default async function AdminPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSignedInUser();
  if (!user) redirect("/admin/login");

  // Staff only. A partner can read leads — their own — so "signed in" alone
  // would let one open the whole inbox. Send everyone else to their own area.
  if (!isStaff(user.role)) redirect(homePathFor(user.role) as Route);

  // A temporary password is for signing in once, not for working (PRT-12).
  if (user.mustChangePassword) redirect("/admin/change-password");

  const links = [
    can(user.role, "leads.read") && {
      href: "/admin/dashboard" as const,
      label: "Dashboard",
    },
    can(user.role, "leads.read") && { href: "/admin" as const, label: "Leads" },
    can(user.role, "leads.read") && {
      href: "/admin/support" as const,
      label: "Questions",
    },
    can(user.role, "payments.read") && {
      href: "/admin/payments" as const,
      label: "Payments",
    },
    can(user.role, "partners.manage") && {
      href: "/admin/partners" as const,
      label: "Partners",
    },
    can(user.role, "partners.manage") && {
      href: "/admin/reports/partners" as const,
      label: "Reports",
    },
    can(user.role, "content.write") && {
      href: "/admin/universities" as const,
      label: "Universities",
    },
    can(user.role, "content.write") && {
      href: "/admin/courses" as const,
      label: "Courses",
    },
    can(user.role, "content.write") && {
      href: "/admin/content" as const,
      label: "Content",
    },
    can(user.role, "content.write") && {
      href: "/admin/settings" as const,
      label: "Settings",
    },
    can(user.role, "users.manage") && {
      href: "/admin/users" as const,
      label: "Staff",
    },
    can(user.role, "audit.read") && {
      href: "/admin/activity" as const,
      label: "Activity",
    },
  ].filter((link) => link !== false);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-4 px-4">
          <Link href="/admin" className="font-heading font-bold text-ink">
            College Suggester
          </Link>

          <nav
            aria-label="Admin sections"
            className="flex flex-wrap items-center gap-1"
          >
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-gray-700 hover:bg-primary-50 hover:text-primary-700"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-3 text-sm">
            <span className="text-gray-600">
              {user.name}
              <span className="ms-2 text-gray-400">
                {user.role.replace("_", " ")}
              </span>
            </span>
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
