import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import {
  getCourseOptionsForDates,
  listDatesForAdmin,
} from "@/lib/catalogue/admin-university-extras";

import { DatesEditor } from "./dates-editor";

export const metadata: Metadata = { title: "Important dates" };

/** Important dates, soonest first. Kept current each admission season. */
export default async function UniversityDatesPage({
  params,
}: PageProps<"/admin/universities/[id]/dates">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  if (!(await getUniversityForAdmin(id))) notFound();
  const [items, courses] = await Promise.all([
    listDatesForAdmin(id),
    getCourseOptionsForDates(id),
  ]);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-gray-600">
        Dates students plan around, soonest first. Update them every admission
        season: the website shows a date as it is, so last year&rsquo;s would
        mislead.
      </p>
      <DatesEditor universityId={id} dates={items} courses={courses} />
    </div>
  );
}
