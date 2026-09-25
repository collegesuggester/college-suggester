import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { TestimonialsEditor } from "./testimonials-editor";

export const metadata: Metadata = { title: "Testimonials" };

export default async function TestimonialsPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const rows = await db.testimonial.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      studentName: true,
      course: true,
      rating: true,
      consentOnFile: true,
      visibility: true,
      translations: { where: { locale: "en" } },
    },
  });
  const items = rows.map((row) => ({
    id: row.id,
    studentName: row.studentName,
    course: row.course ?? "",
    quote: row.translations[0]?.quote ?? "",
    rating: row.rating === null ? "" : String(row.rating),
    consentOnFile: row.consentOnFile,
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
        <h1 className="mt-2 text-xl font-bold">Testimonials</h1>
        <p className="mt-1 text-sm text-gray-600">
          Real students, real words. A testimonial is shown only when you have
          the student&rsquo;s consent on file. Never write one for a student.
        </p>
      </div>
      <TestimonialsEditor items={items} />
    </div>
  );
}
