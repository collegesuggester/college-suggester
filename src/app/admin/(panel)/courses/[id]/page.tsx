import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import {
  getCategoryOptions,
  getCourseForAdmin,
} from "@/lib/catalogue/admin-courses";
import {
  courseArchiveRedirectOptions,
  pageStatus,
} from "@/lib/catalogue/course-catalogue-schema";

import { CourseForm } from "../course-form";
import {
  CourseArchiveForm,
  CourseRestoreForm,
  CourseVisibilityForm,
} from "../course-status-forms";

export async function generateMetadata({
  params,
}: PageProps<"/admin/courses/[id]">): Promise<Metadata> {
  const { id } = await params;
  const course = await getCourseForAdmin(id);
  return { title: course?.english.name ?? "Course" };
}

/** One course: whether it has a page, then everything students read about it. */
export default async function AdminCoursePage({
  params,
  searchParams,
}: PageProps<"/admin/courses/[id]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  const [course, categories, query] = await Promise.all([
    getCourseForAdmin(id),
    getCategoryOptions(),
    searchParams,
  ]);
  if (!course) notFound();

  const status = pageStatus({
    visible: course.visible,
    archived: course.archived,
    collegeCount: course.liveOfferings,
    hasDescription: course.hasDescription,
  });

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/admin/courses"
          className="text-sm font-medium text-primary-700"
        >
          ← All courses
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{course.english.name}</h1>
          {course.archived ? (
            <Badge tone="gray">Archived</Badge>
          ) : course.visible ? (
            <Badge tone="green">Live</Badge>
          ) : (
            <Badge tone="amber">Hidden</Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-600">
          {course.address} · {course.liveOfferings}{" "}
          {course.liveOfferings === 1 ? "live college" : "live colleges"}
        </p>
        {query.created === "1" && (
          <p
            role="status"
            className="mt-3 rounded-md bg-green-50 p-3 text-sm text-green-800"
          >
            Added. It&rsquo;s hidden until you make it live.
          </p>
        )}
      </div>

      <section
        aria-labelledby="on-website"
        className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-5 lg:grid-cols-2"
      >
        <div className="grid content-start gap-3">
          <h2 id="on-website" className="font-heading font-semibold text-ink">
            On the website
          </h2>
          <p className="text-sm text-gray-700">
            {status.note}
            {status.live && (
              <>
                {" "}
                <a
                  href={course.address}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary-700 underline underline-offset-2"
                >
                  Open the page
                </a>
                .
              </>
            )}
          </p>
          {course.archived ? (
            <>
              <p className="text-sm text-gray-700">
                Its page sends visitors to{" "}
                <strong>{course.redirect?.toPath ?? "—"}</strong>
                {course.redirect
                  ? ` (${course.redirect.hits} visits so far).`
                  : "."}{" "}
                Restoring brings it back as Hidden.
              </p>
              <CourseRestoreForm id={course.id} />
            </>
          ) : (
            <>
              <p className="text-sm text-gray-600">
                Hiding it removes its page and its place in the course list.
                Colleges that offer it keep showing it on their own pages.
              </p>
              <CourseVisibilityForm id={course.id} live={course.visible} />
            </>
          )}
        </div>

        {!course.archived && (
          <div className="grid content-start gap-3 border-t border-gray-200 pt-4 lg:border-s lg:border-t-0 lg:ps-4 lg:pt-0">
            <h2 className="font-heading font-semibold text-ink">Archive</h2>
            <p className="text-sm text-gray-700">
              For a course that no longer belongs in the catalogue. Its page
              keeps working by sending visitors somewhere close, so links from
              Google don&rsquo;t break. You can restore it any time.
            </p>
            <CourseArchiveForm
              id={course.id}
              options={courseArchiveRedirectOptions({
                slug: course.categorySlug,
                name: course.categoryName,
                hasOtherCourses: course.hasOtherCourses,
              })}
            />
          </div>
        )}
      </section>

      <CourseForm
        id={course.id}
        defaults={{
          name: course.english.name,
          slug: course.slug,
          categorySlug: course.categorySlug,
          level: course.level,
          typicalDurationYears:
            course.typicalDurationYears === null
              ? ""
              : String(course.typicalDurationYears),
          shortDescription: course.english.shortDescription,
          overview: course.english.overview,
          eligibilitySummary: course.english.eligibilitySummary,
          careerScope: course.english.careerScope,
          admissionProcess: course.english.admissionProcess,
          seoTitle: course.english.seoTitle,
          seoDescription: course.english.seoDescription,
        }}
        categories={categories}
      />
    </div>
  );
}
