import { BookOpen, Plus } from "lucide-react";
import type { Metadata } from "next";

import {
  headerActionClasses,
  PageHeader,
} from "@/components/admin/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getCourseCatalogueForAdmin } from "@/lib/catalogue/admin-courses";
import {
  COURSE_LEVEL_LABELS,
  pageStatus,
} from "@/lib/catalogue/course-catalogue-schema";

import { MoveButtons } from "./catalogue-parts";
import { AddCategoryForm, CategoryControls } from "./category-controls";

export const metadata: Metadata = { title: "Courses" };

/**
 * The course catalogue (CRS-03): the fields and the courses in them, with
 * what each course's page needs. The order here is the order on the website.
 */
export default async function AdminCoursesPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { categories, archived } = await getCourseCatalogueForAdmin();

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={BookOpen}
        title="Courses"
        description={
          <p className="max-w-2xl">
            The fields and courses students browse. A course page appears once a
            live college offers the course or it has an overview. Colleges add
            their own fees and marks under each university.
          </p>
        }
        actions={
          <Link
            href="/admin/courses/new"
            className={headerActionClasses.primary}
          >
            <Plus aria-hidden="true" className="size-4" />
            Add course
          </Link>
        }
      />

      <div className="grid gap-4">
        {categories.map((category, categoryIndex) => (
          <section
            key={category.id}
            aria-labelledby={`field-${category.slug}`}
            className="rounded-lg border border-gray-200 bg-white p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id={`field-${category.slug}`}
                className="font-heading font-semibold text-ink"
              >
                {category.name}
                {!category.visible && (
                  <span className="ms-2 align-middle">
                    <Badge tone="amber">Field hidden</Badge>
                  </span>
                )}
              </h2>
              <div className="flex flex-wrap items-center gap-1">
                <MoveButtons
                  kind="category"
                  id={category.id}
                  first={categoryIndex === 0}
                  last={categoryIndex === categories.length - 1}
                  label={category.name}
                />
                <CategoryControls
                  id={category.id}
                  name={category.name}
                  visible={category.visible}
                />
              </div>
            </div>

            {category.courses.length === 0 ? (
              <p className="mt-3 text-sm text-gray-600">
                No courses in this field yet.
              </p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {category.courses.map((course, index) => {
                  const status = pageStatus({
                    visible: course.visible,
                    archived: false,
                    collegeCount: course.liveOfferings,
                    hasDescription: course.hasDescription,
                  });
                  return (
                    <li
                      key={course.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-200 p-3"
                    >
                      <Link
                        href={
                          `/admin/courses/${course.id}` as `/admin/courses/${string}`
                        }
                        className="min-w-0 flex-1 hover:text-primary-700"
                      >
                        <span className="block font-medium text-ink">
                          {course.name}
                        </span>
                        <span className="block text-sm text-gray-600">
                          {COURSE_LEVEL_LABELS[course.level]} ·{" "}
                          {course.liveOfferings === 1
                            ? "1 live college"
                            : `${course.liveOfferings} live colleges`}{" "}
                          · {status.note}
                        </span>
                      </Link>
                      <div className="flex items-center gap-2">
                        {status.live ? (
                          <Badge tone="green">Has a page</Badge>
                        ) : course.visible ? (
                          <Badge tone="amber">No page yet</Badge>
                        ) : (
                          <Badge tone="gray">Hidden</Badge>
                        )}
                        <MoveButtons
                          kind="course"
                          id={course.id}
                          first={index === 0}
                          last={index === category.courses.length - 1}
                          label={course.name}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>

      <section
        aria-labelledby="add-field"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h2 id="add-field" className="mb-3 font-heading font-semibold text-ink">
          Add a field
        </h2>
        <AddCategoryForm />
      </section>

      {archived.length > 0 && (
        <section aria-labelledby="archived-courses">
          <h2
            id="archived-courses"
            className="font-heading font-semibold text-ink"
          >
            Archived courses ({archived.length})
          </h2>
          <ul className="mt-2 grid gap-2">
            {archived.map((course) => (
              <li key={course.id}>
                <Link
                  href={
                    `/admin/courses/${course.id}` as `/admin/courses/${string}`
                  }
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300"
                >
                  <span className="font-medium text-ink">
                    {course.name}{" "}
                    <span className="font-normal text-gray-600">
                      · {course.categoryName}
                    </span>
                  </span>
                  <Badge tone="gray">Archived</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
