import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getCityNames } from "@/lib/catalogue/admin-universities";
import { EMPTY_UNIVERSITY_FORM } from "@/lib/catalogue/university-form-values";
import { getStateOptions } from "@/lib/catalogue/states";

import { UniversityForm } from "../university-form";

export const metadata: Metadata = { title: "Add university" };

/** A new university starts Hidden; nobody sees it until it's checked. */
export default async function NewUniversityPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const [states, cities] = await Promise.all([
    getStateOptions("en"),
    getCityNames(),
  ]);

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/admin/universities"
          className="text-sm font-medium text-primary-700"
        >
          ← All universities
        </Link>
        <h1 className="mt-2 text-xl font-bold">Add university</h1>
        <p className="mt-1 text-sm text-gray-600">
          It stays hidden from students until you check it and make it live.
          Many at once? Use the University Data Template import instead.
        </p>
      </div>

      <UniversityForm
        id={null}
        defaults={EMPTY_UNIVERSITY_FORM}
        states={states}
        cities={cities}
      />
    </div>
  );
}
