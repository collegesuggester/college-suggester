import {
  Bookmark,
  ClipboardList,
  FolderLock,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  ReceiptText,
  UserRound,
} from "lucide-react";
import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { features } from "@/config/features";
import { localizedPath } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { signOut } from "@/lib/auth/sign-in-action";
import { getSignedInUser } from "@/lib/auth/session";

// A student's own pages are private: never in search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * The student area (DASH-02). Every page in it is behind this check: a
 * signed-in student only; anyone else goes to the student sign-in. It runs
 * on the server on every request.
 */
export default async function StudentLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale) || !features.studentPortal) {
    notFound();
  }
  setRequestLocale(locale);

  const user = await getSignedInUser();
  if (!user || user.role !== "student") {
    redirect(localizedPath(locale, "/login/student") as Route);
  }

  const t = await getTranslations("Student");
  const links = [
    {
      href: "/student" as const,
      label: t("navDashboard"),
      icon: LayoutDashboard,
    },
    {
      href: "/student/profile" as const,
      label: t("navProfile"),
      icon: UserRound,
    },
    {
      href: "/student/colleges" as const,
      label: t("navColleges"),
      icon: Bookmark,
    },
    {
      href: "/student/applications" as const,
      label: t("navApplications"),
      icon: ClipboardList,
    },
    {
      href: "/student/documents" as const,
      label: t("navDocuments"),
      icon: FolderLock,
    },
    {
      href: "/student/subscription" as const,
      label: t("navSubscription"),
      icon: CreditCard,
    },
    {
      href: "/student/payments" as const,
      label: t("navPayments"),
      icon: ReceiptText,
    },
    {
      href: "/student/support" as const,
      label: t("navSupport"),
      icon: LifeBuoy,
    },
  ];

  return (
    <div className="bg-linear-to-b from-surface-alt to-white">
      {/* minmax(0,1fr): on phones the menu scrolls sideways inside its own
          row instead of widening the whole page. */}
      <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-6 py-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
        <nav
          aria-label={t("areaLabel")}
          className="rounded-2xl border border-gray-200 bg-white p-2 shadow-xs lg:sticky lg:top-24"
        >
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {links.map(({ href, label, icon: Icon }) => (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
                  className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap text-gray-700 hover:bg-primary-50 hover:text-primary-700"
                >
                  <Icon aria-hidden="true" className="size-4.5 shrink-0" />
                  {label}
                </Link>
              </li>
            ))}
            <li className="shrink-0 lg:mt-2 lg:border-t lg:border-gray-100 lg:pt-2">
              <form action={signOut}>
                <button
                  type="submit"
                  className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap text-gray-700 hover:bg-red-50 hover:text-red-700 lg:w-full"
                >
                  <LogOut aria-hidden="true" className="size-4.5 shrink-0" />
                  {t("signOut")}
                </button>
              </form>
            </li>
          </ul>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
