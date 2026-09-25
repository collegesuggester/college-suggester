import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { PageEditor } from "./page-editor";

export const metadata: Metadata = { title: "Edit page" };

export default async function EditPagePage({
  params,
}: PageProps<"/admin/content/pages/[slug]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { slug } = await params;
  const page = await db.page.findUnique({
    where: { slug },
    select: {
      slug: true,
      visibility: true,
      translations: { where: { locale: "en" } },
    },
  });
  if (!page) notFound();
  const text = page.translations[0];

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link
          href="/admin/content/pages"
          className="text-sm font-medium text-primary-700"
        >
          ← Pages
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{text?.title ?? page.slug}</h1>
          {page.visibility === "live" ? (
            <Badge tone="green">Published</Badge>
          ) : (
            <Badge tone="amber">Hidden</Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-600">
          Address: /{page.slug}. Write the page in English; other languages show
          it until a translation is added.
        </p>
      </div>
      <PageEditor
        slug={page.slug}
        live={page.visibility === "live"}
        defaults={{
          title: text?.title ?? "",
          body: text?.body ?? "",
          seoTitle: text?.seoTitle ?? "",
          seoDescription: text?.seoDescription ?? "",
        }}
      />
    </div>
  );
}
