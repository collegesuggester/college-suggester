import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import {
  getCourseChoices,
  getExamChoices,
  getUniversityCourseForAdmin,
} from "@/lib/catalogue/admin-university-courses";
import { courseFormValues } from "@/lib/catalogue/university-course-form-values";
import { courseLiveBlockers } from "@/lib/catalogue/university-course-schema";

import { CourseForm } from "../course-form";
import {
  CourseArchiveForm,
  CourseRestoreForm,
  CourseVisibilityForm,
} from "../course-status-forms";

export const metadata: Metadata = { title: "Course and fees" };

/** One course at this university: on the website or not, then its details. */
export default async function UniversityCoursePage({
  params,
  searchParams,
}: PageProps<"/admin/universities/[id]/courses/[courseId]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id, courseId } = await params;
  const [row, courseChoices, examChoices, query] = await Promise.all([
    getUniversityCourseForAdmin(id, courseId),
    getCourseChoices(),
    getExamChoices(),
    searchParams,
  ]);
  if (!row) notFound();

  const archived = row.archivedAt !== null;
  const live = row.visibility === "live";
  const ids = { universityId: id, id: row.id };

  return (
    <div className="grid gap-5">
      <div>
        <Link
          href={
            `/admin/universities/${id}/courses` as `/admin/universities/${string}/courses`
          }
          className="text-sm font-medium text-primary-700"
        >
          ← All courses
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="font-heading text-lg font-bold">
            {row.courseName}
            {row.specialisation && ` — ${row.specialisation}`}
          </h2>
          {archived ? (
            <Badge tone="gray">Archived</Badge>
          ) : live ? (
            <Badge tone="green">Live</Badge>
          ) : (
            <Badge tone="amber">Hidden</Badge>
          )}
        </div>
      </div>

      {query.created === "1" && (
        <p
          role="status"
          className="rounded-md bg-green-50 p-3 text-sm text-green-800"
        >
          Added. It&rsquo;s hidden until its fees are checked and you make it
          live.
        </p>
      )}

      <section
        aria-label="On the website"
        className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-5 lg:grid-cols-2"
      >
        <div className="grid content-start gap-3">
          <h3 className="font-heading font-semibold text-ink">
            On the website
          </h3>
          {archived ? (
            <>
              <p className="text-sm text-gray-700">
                Archived: not on the website. Restoring brings it back as
                Hidden.
              </p>
              <CourseRestoreForm {...ids} />
            </>
          ) : (
            <>
              <p className="text-sm text-gray-700">
                {live
                  ? "Live: shown on the university’s page, in search and in compare."
                  : "Hidden: only the team can see it."}
              </p>
              <CourseVisibilityForm
                {...ids}
                live={live}
                blockers={courseLiveBlockers(row)}
              />
            </>
          )}
        </div>
        {!archived && (
          <div className="grid content-start gap-3 border-t border-gray-200 pt-4 lg:border-s lg:border-t-0 lg:ps-4 lg:pt-0">
            <h3 className="font-heading font-semibold text-ink">Archive</h3>
            <p className="text-sm text-gray-700">
              For a course the university no longer offers. It comes off the
              website; nothing is lost, and you can restore it.
            </p>
            <CourseArchiveForm {...ids} />
          </div>
        )}
      </section>

      <CourseForm
        universityId={id}
        id={row.id}
        defaults={courseFormValues(row)}
        courseChoices={courseChoices}
        examChoices={examChoices}
      />
    </div>
  );
}
