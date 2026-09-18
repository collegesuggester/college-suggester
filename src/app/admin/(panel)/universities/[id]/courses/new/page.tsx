import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import {
  getCourseChoices,
  getExamChoices,
} from "@/lib/catalogue/admin-university-courses";
import { EMPTY_COURSE_FORM } from "@/lib/catalogue/university-course-form-values";

import { CourseForm } from "../course-form";

export const metadata: Metadata = { title: "Add course" };

/** A new course starts Hidden; its fees are checked before students see them. */
export default async function NewUniversityCoursePage({
  params,
}: PageProps<"/admin/universities/[id]/courses/new">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  const [university, courseChoices, examChoices] = await Promise.all([
    getUniversityForAdmin(id),
    getCourseChoices(),
    getExamChoices(),
  ]);
  if (!university) notFound();

  return (
    <div className="grid gap-4">
      <h2 className="font-heading text-lg font-bold">Add course</h2>
      <CourseForm
        universityId={id}
        id={null}
        defaults={EMPTY_COURSE_FORM}
        courseChoices={courseChoices}
        examChoices={examChoices}
      />
    </div>
  );
}
