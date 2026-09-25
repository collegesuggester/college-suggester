import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { readBullets } from "@/lib/content/landing-pages";
import { db } from "@/lib/db";

import { LandingForm, LandingVisibility } from "../landing-form";

export const metadata: Metadata = { title: "Edit landing page" };

export default async function EditLandingPagePage({
  params,
  searchParams,
}: PageProps<"/admin/content/landing-pages/[slug]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { slug } = await params;
  const { created } = await searchParams;
  const page = await db.landingPage.findUnique({
    where: { slug },
    select: {
      slug: true,
      visibility: true,
      isIndexable: true,
      translations: { where: { locale: "en" } },
    },
  });
  if (!page) notFound();
  const text = page.translations[0];

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link
          href="/admin/content/landing-pages"
          className="text-sm font-medium text-primary-700"
        >
          ← Landing pages
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{text?.headline ?? page.slug}</h1>
          {page.visibility === "live" ? (
            <Badge tone="green">Published</Badge>
          ) : (
            <Badge tone="amber">Hidden</Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-600">Address: /{page.slug}</p>
        {created && (
          <p role="status" className="mt-2 text-sm text-green-800">
            Created. It is hidden until you publish it below.
          </p>
        )}
      </div>
      <LandingForm
        slug={page.slug}
        defaults={{
          headline: text?.headline ?? "",
          subheadline: text?.subheadline ?? "",
          bullets: readBullets(text?.body).join("\n"),
          formTitle: text?.formTitle ?? "",
          seoTitle: text?.seoTitle ?? "",
          seoDescription: text?.seoDescription ?? "",
          isIndexable: page.isIndexable,
        }}
      />
      <LandingVisibility slug={page.slug} live={page.visibility === "live"} />
    </div>
  );
}
