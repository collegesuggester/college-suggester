import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { historyHref } from "@/lib/audit/activity-filters";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import { universityPath } from "@/lib/catalogue/university-paths";

import { UniversityTabs } from "./tabs";

/**
 * One university in the admin panel: its name and status, then tabs for the
 * parts of it (Details, Courses and fees, …). Each page checks access again,
 * because a layout isn't re-run on client-side navigation.
 */
export default async function AdminUniversityLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: ReactNode;
}) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  const university = await getUniversityForAdmin(id);
  if (!university) notFound();

  const archived = university.archivedAt !== null;
  const live = university.visibility === "live";

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/admin/universities"
          className="text-sm font-medium text-primary-700"
        >
          ← All universities
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{university.name}</h1>
          {archived ? (
            <Badge tone="gray">Archived</Badge>
          ) : live ? (
            <Badge tone="green">Live</Badge>
          ) : (
            <Badge tone="amber">Hidden</Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-600">
          {universityPath(university.slug)} · {university._count.courses}{" "}
          courses · {university._count.faqs} FAQs · {university._count.images}{" "}
          images
          {can(user.role, "audit.read") && (
            <>
              {" · "}
              <Link
                href={historyHref("university", university.id) as Route}
                className="font-medium text-primary-700 underline underline-offset-4"
              >
                History
              </Link>
            </>
          )}
        </p>
      </div>

      <UniversityTabs
        id={university.id}
        counts={{ ...university._count, cutoffs: university.cutoffCount }}
      />

      {children}
    </div>
  );
}
