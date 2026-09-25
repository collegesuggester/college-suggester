import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";

import { LandingForm } from "../landing-form";

export const metadata: Metadata = { title: "New landing page" };

export default async function NewLandingPagePage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link
          href="/admin/content/landing-pages"
          className="text-sm font-medium text-primary-700"
        >
          ← Landing pages
        </Link>
        <h1 className="mt-2 text-xl font-bold">New landing page</h1>
        <p className="mt-1 text-sm text-gray-600">
          It starts hidden. Publish it when your ad is ready.
        </p>
      </div>
      <LandingForm
        slug={null}
        defaults={{
          headline: "",
          subheadline: "",
          bullets: "",
          formTitle: "",
          seoTitle: "",
          seoDescription: "",
          isIndexable: true,
        }}
      />
    </div>
  );
}
