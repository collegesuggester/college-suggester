import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { plainText } from "@/lib/content/page-schema";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Pages" };

/** The client's pages and whether each is on the website (A15). */
export default async function PagesListPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const pages = await db.page.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      slug: true,
      visibility: true,
      translations: {
        where: { locale: "en" },
        select: { title: true, body: true },
      },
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
        <h1 className="mt-2 text-xl font-bold">Pages</h1>
        <p className="mt-1 text-sm text-gray-600">
          A page is hidden until you publish it, and its footer link appears
          with it. The Terms, Privacy and Refund pages are needed before online
          payments (Razorpay checks them).
        </p>
      </div>
      <ul className="grid gap-2">
        {pages.map((page) => {
          const text = page.translations[0];
          const written = plainText(text?.body ?? "").length > 0;
          return (
            <li key={page.slug}>
              <Link
                href={
                  `/admin/content/pages/${page.slug}` as `/admin/content/pages/${string}`
                }
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300"
              >
                <span>
                  <span className="block font-medium text-ink">
                    {text?.title ?? page.slug}
                  </span>
                  <span className="block text-sm text-gray-600">
                    /{page.slug} · {written ? "text written" : "no text yet"}
                  </span>
                </span>
                {page.visibility === "live" ? (
                  <Badge tone="green">Published</Badge>
                ) : (
                  <Badge tone="amber">Hidden</Badge>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
