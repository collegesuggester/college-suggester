import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { FaqsEditor } from "./faqs-editor";

export const metadata: Metadata = { title: "Homepage questions" };

export default async function FaqsPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const rows = await db.faq.findMany({
    where: { isHomepage: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      visibility: true,
      translations: { where: { locale: "en" } },
    },
  });
  const faqs = rows.map((row) => ({
    id: row.id,
    question: row.translations[0]?.question ?? "",
    answer: row.translations[0]?.answer ?? "",
    visible: row.visibility === "live",
  }));

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link
          href="/admin/content"
          className="text-sm font-medium text-primary-700"
        >
          ← Content
        </Link>
        <h1 className="mt-2 text-xl font-bold">Homepage questions</h1>
        <p className="mt-1 text-sm text-gray-600">
          Questions students ask most, shown near the bottom of the homepage.
          Each college has its own questions in its own page.
        </p>
      </div>
      <FaqsEditor faqs={faqs} />
    </div>
  );
}
