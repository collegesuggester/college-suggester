import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import { listFaqsForAdmin } from "@/lib/catalogue/admin-university-extras";

import { FaqsEditor } from "./faqs-editor";

export const metadata: Metadata = { title: "FAQs" };

/** Questions students ask about this university, in the order the page shows them. */
export default async function UniversityFaqsPage({
  params,
}: PageProps<"/admin/universities/[id]/faqs">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  if (!(await getUniversityForAdmin(id))) notFound();
  const items = await listFaqsForAdmin(id);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-gray-600">
        Questions students ask about this university, in the order the page
        shows them.
      </p>
      <FaqsEditor universityId={id} faqs={items} />
    </div>
  );
}
