import { LogOut } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { LogoImage } from "@/components/layout/wordmark";
import { Avatar } from "@/components/ui/avatar";
import { signOut } from "@/lib/auth/sign-in-action";
import { can, homePathFor, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";

import { AdminNav, type AdminNavGroup, type AdminNavLink } from "./admin-nav";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  content_editor: "Content Editor",
};

/**
 * The signed-in shell.
 *
 * Every page inside this folder is behind it, so there is one place that
 * decides whether someone is allowed in — a page can't be added later and
 * accidentally left open. The check runs on the server on every request, not
 * once at sign-in.
 *
 * Look: a dark brand sidebar (the homepage's gradient) with the sections in
 * groups from large screens up; on phones the same sections as a row of tabs
 * under a compact top bar.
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

  const link = (
    allowed: boolean,
    href: Route,
    label: string,
    icon: AdminNavLink["icon"],
  ): AdminNavLink[] => (allowed ? [{ href, label, icon }] : []);

  const groups: AdminNavGroup[] = [
    {
      title: "Work",
      links: [
        ...link(
          can(user.role, "leads.read"),
          "/admin/dashboard",
          "Dashboard",
          "dashboard",
        ),
        ...link(can(user.role, "leads.read"), "/admin", "Leads", "leads"),
        ...link(
          can(user.role, "leads.read"),
          "/admin/support",
          "Questions",
          "questions",
        ),
        ...link(
          can(user.role, "payments.read"),
          "/admin/payments",
          "Payments",
          "payments",
        ),
      ],
    },
    {
      title: "Partners",
      links: [
        ...link(
          can(user.role, "partners.manage"),
          "/admin/partners",
          "Partners",
          "partners",
        ),
        ...link(
          can(user.role, "partners.manage"),
          "/admin/reports/partners",
          "Reports",
          "reports",
        ),
      ],
    },
    {
      title: "Website",
      links: [
        ...link(
          can(user.role, "content.write"),
          "/admin/universities",
          "Universities",
          "universities",
        ),
        ...link(
          can(user.role, "content.write"),
          "/admin/courses",
          "Courses",
          "courses",
        ),
        ...link(
          can(user.role, "content.write"),
          "/admin/content",
          "Content",
          "content",
        ),
        ...link(
          can(user.role, "content.write"),
          "/admin/settings",
          "Settings",
          "settings",
        ),
      ],
    },
    {
      title: "Admin",
      links: [
        ...link(
          can(user.role, "users.manage"),
          "/admin/users",
          "Staff",
          "staff",
        ),
        ...link(
          can(user.role, "audit.read"),
          "/admin/activity",
          "Activity",
          "activity",
        ),
      ],
    },
  ].filter((group) => group.links.length > 0);

  const role = ROLE_LABELS[user.role] ?? user.role.replace("_", " ");

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17.5rem_minmax(0,1fr)]">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-primary-700 focus:shadow-lg"
      >
        Skip to content
      </a>

      <aside className="relative isolate z-20 overflow-hidden text-white lg:sticky lg:top-0 lg:h-dvh">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-hero" />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-dots opacity-60"
        />

        {/* Phones: brand + account on one row, the sections below.
            Large screens: brand, sections, account, top to bottom. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 pt-3 pb-3 lg:h-full lg:grid-cols-1 lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:items-stretch lg:gap-y-6 lg:px-4 lg:py-5">
          <Link
            href="/admin"
            className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 lg:px-1"
          >
            <span className="shrink-0 rounded-xl bg-white px-2 py-1 shadow-md">
              <LogoImage className="h-8 sm:h-8" />
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block truncate font-heading text-sm leading-tight font-bold text-white">
                College Suggester
              </span>
              <span className="block text-xs font-medium text-gold-300">
                Office
              </span>
            </span>
          </Link>

          <AdminNav
            groups={groups}
            className="col-span-2 row-start-2 lg:col-span-1"
          />

          <div className="col-start-2 row-start-1 flex items-center gap-2 lg:col-start-1 lg:row-start-3 lg:gap-3 lg:rounded-xl lg:bg-white/8 lg:p-3 lg:ring-1 lg:ring-white/10">
            <Avatar name={user.name} className="size-8 lg:size-9" />
            {/* The name once, on every screen size. */}
            <div className="max-w-36 min-w-0 lg:max-w-none lg:flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {user.name}
              </p>
              <p className="hidden truncate text-xs text-primary-200 sm:block">
                {role}
              </p>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                title="Sign out"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-primary-100 transition-colors hover:bg-white/12 hover:text-white"
              >
                <LogOut aria-hidden="true" className="size-[18px]" />
                <span className="max-sm:sr-only lg:sr-only">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      <main
        id="admin-main"
        className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        {/* No entrance animation here: a transform would become the frame
            for any fixed-position element inside the pages. */}
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
