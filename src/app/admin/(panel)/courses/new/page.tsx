import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getCategoryOptions } from "@/lib/catalogue/admin-courses";

import { CourseForm, EMPTY_COURSE_FORM } from "../course-form";

export const metadata: Metadata = { title: "Add course" };

/** A new course starts Hidden; it is shown once it is ready. */
export default async function NewCoursePage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const categories = await getCategoryOptions();

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/admin/courses"
          className="text-sm font-medium text-primary-700"
        >
          ← All courses
        </Link>
        <h1 className="mt-2 text-xl font-bold">Add course</h1>
        <p className="mt-1 text-sm text-gray-600">
          It stays hidden until you make it live. Colleges then add their own
          fees and marks for it under each university.
        </p>
      </div>

      <CourseForm
        id={null}
        defaults={EMPTY_COURSE_FORM}
        categories={categories}
      />
    </div>
  );
}
