import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import { listUniversityCoursesForAdmin } from "@/lib/catalogue/admin-university-courses";
import { formatRupees } from "@/lib/catalogue/format";
import { STUDY_MODE_LABELS } from "@/lib/catalogue/university-course-schema";

export const metadata: Metadata = { title: "Courses and fees" };

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

/** Every course this university offers, with its fee and status. */
export default async function UniversityCoursesPage({
  params,
}: PageProps<"/admin/universities/[id]/courses">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  const university = await getUniversityForAdmin(id);
  if (!university) notFound();
  const rows = await listUniversityCoursesForAdmin(id);

  const base = `/admin/universities/${id}/courses`;
  const hiddenCount = rows.filter(
    (row) => !row.archived && row.visibility === "hidden",
  ).length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          Students only see live courses, and only while the university is live.
          {hiddenCount > 0 && ` ${hiddenCount} still hidden.`}
        </p>
        <Link
          href={`${base}/new` as `/admin/universities/${string}/courses/new`}
          className={buttonVariants({ variant: "primary" })}
        >
          Add course
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="font-semibold text-ink">No courses yet</p>
          <p className="mt-1 text-gray-600">
            Add the courses it offers, with their fees and eligibility.
          </p>
        </div>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="hidden gap-3 px-3 text-xs font-medium tracking-wide text-gray-500 uppercase lg:grid lg:grid-cols-[1fr_8rem_9rem_7rem_8rem_6rem]"
          >
            <span>Course</span>
            <span>Duration</span>
            <span>Total fee</span>
            <span>Min %</span>
            <span>Fees checked</span>
            <span>Status</span>
          </div>
          <ul className="grid gap-2">
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={
                    `${base}/${row.id}` as `/admin/universities/${string}/courses/${string}`
                  }
                  className="grid gap-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 lg:grid-cols-[1fr_8rem_9rem_7rem_8rem_6rem] lg:items-center lg:gap-3"
                >
                  <span>
                    <span className="block font-medium text-ink">
                      {row.courseName}
                      {row.isPopular && (
                        <span className="ms-2 align-middle">
                          <Badge tone="violet">Popular</Badge>
                        </span>
                      )}
                    </span>
                    {row.specialisation && (
                      <span className="block text-sm text-gray-600">
                        {row.specialisation}
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-gray-700">
                    {row.durationYears} yr ·{" "}
                    {
                      STUDY_MODE_LABELS[
                        row.mode as keyof typeof STUDY_MODE_LABELS
                      ]
                    }
                  </span>
                  <span className="text-sm font-medium text-gray-800 tabular-nums">
                    {formatRupees(row.totalFee)}
                  </span>
                  <span className="text-sm text-gray-700">
                    {row.minPercentGeneral === null
                      ? "—"
                      : `${row.minPercentGeneral}%`}
                  </span>
                  <span className="text-sm text-gray-700">
                    {row.lastVerifiedOn
                      ? dateFormat.format(row.lastVerifiedOn)
                      : "Not yet"}
                  </span>
                  <span>
                    {row.archived ? (
                      <Badge tone="gray">Archived</Badge>
                    ) : row.visibility === "live" ? (
                      <Badge tone="green">Live</Badge>
                    ) : (
                      <Badge tone="amber">Hidden</Badge>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
