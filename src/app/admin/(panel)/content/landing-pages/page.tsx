import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Landing pages" };

/** Campaign pages an ad points at (LP-01…03), with the leads each has brought. */
export default async function LandingPagesPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const pages = await db.landingPage.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      slug: true,
      visibility: true,
      translations: { where: { locale: "en" }, select: { headline: true } },
      _count: { select: { leadEnquiries: true } },
    },
  });

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link
          href="/admin/content"
          className="text-sm font-medium text-primary-700"
        >
          ← Content
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">Landing pages</h1>
          <Link
            href="/admin/content/landing-pages/new"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            New landing page
          </Link>
        </div>
        <p className="mt-1 text-sm text-gray-600">
          A short page for an ad to point at: a headline, a few reasons and the
          enquiry form. Every lead it brings is marked with the page.
        </p>
      </div>
      {pages.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          No landing pages yet.
        </p>
      ) : (
        <ul className="grid gap-2">
          {pages.map((page) => (
            <li key={page.slug}>
              <Link
                href={
                  `/admin/content/landing-pages/${page.slug}` as `/admin/content/landing-pages/${string}`
                }
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300"
              >
                <span>
                  <span className="block font-medium text-ink">
                    {page.translations[0]?.headline ?? page.slug}
                  </span>
                  <span className="block text-sm text-gray-600">
                    /{page.slug} · {page._count.leadEnquiries}{" "}
                    {page._count.leadEnquiries === 1 ? "enquiry" : "enquiries"}
                  </span>
                </span>
                {page.visibility === "live" ? (
                  <Badge tone="green">Published</Badge>
                ) : (
                  <Badge tone="amber">Hidden</Badge>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
