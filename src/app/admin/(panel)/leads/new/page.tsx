import type { Metadata } from "next";
import Link from "next/link";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { listAssignablePartners } from "@/lib/partners/admin-partners";

import { AddLeadForm } from "./add-lead-form";

export const metadata: Metadata = { title: "Add a lead" };

/** One student from a phone call or a walk-in (LEAD-08b). */
export default async function AddLeadPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "leads.import")) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold">Add a lead</h1>
        <p className="mt-2 text-gray-600">
          Your account can&rsquo;t add leads.
        </p>
      </div>
    );
  }

  const partners = await listAssignablePartners();

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link href="/admin" className="text-sm font-medium text-primary-700">
          ← All leads
        </Link>
        <h1 className="mt-2 text-xl font-bold">Add a lead</h1>
        <p className="mt-1 text-sm text-gray-600">
          For a student who called or walked in. Only the name and mobile number
          are needed. A number already in the CRM is never added twice and never
          moves to another partner.
        </p>
      </div>
      <AddLeadForm partners={partners} />
    </div>
  );
}
