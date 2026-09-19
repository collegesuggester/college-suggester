import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import { listScholarshipsForAdmin } from "@/lib/catalogue/admin-university-extras";

import { ScholarshipsEditor } from "./scholarships-editor";

export const metadata: Metadata = { title: "Scholarships" };

/** Only scholarships the university itself publishes, with a link to where. */
export default async function UniversityScholarshipsPage({
  params,
}: PageProps<"/admin/universities/[id]/scholarships">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  if (!(await getUniversityForAdmin(id))) notFound();
  const items = await listScholarshipsForAdmin(id);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-gray-600">
        Only scholarships the university itself publishes, with a link to where.
      </p>
      <ScholarshipsEditor universityId={id} scholarships={items} />
    </div>
  );
}
