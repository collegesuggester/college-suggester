import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import {
  getExamOptions,
  listCutoffsForAdmin,
} from "@/lib/catalogue/admin-cutoffs";
import { getCourseOptionsForDates } from "@/lib/catalogue/admin-university-extras";

import { CutoffsEditor } from "./cutoffs-editor";

export const metadata: Metadata = { title: "Cutoffs" };

/** Last year's closing ranks, from the official counselling result. */
export default async function UniversityCutoffsPage({
  params,
}: PageProps<"/admin/universities/[id]/cutoffs">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  if (!(await getUniversityForAdmin(id))) notFound();
  const [items, courses, exams] = await Promise.all([
    listCutoffsForAdmin(id),
    getCourseOptionsForDates(id),
    getExamOptions(),
  ]);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-gray-600">
        Last year&rsquo;s closing rank for a course, copied from the official
        counselling result (JoSAA, a state counselling body or the
        university&rsquo;s own notice). Every row needs the link it came from.
        Students see it on the course, and the &ldquo;my JEE rank&rdquo; filter
        uses the General (Open) rows. Leave a college empty rather than
        guessing.
      </p>
      <CutoffsEditor
        universityId={id}
        cutoffs={items}
        courses={courses}
        exams={exams}
      />
    </div>
  );
}
