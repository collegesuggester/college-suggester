import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { listImports } from "@/lib/catalogue/import/admin-imports";

import { UploadForm } from "./import-forms";

export const metadata: Metadata = { title: "Import universities" };

const when = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const STATUS = {
  previewed: { label: "Checked, not imported", tone: "amber" },
  applied: { label: "Imported", tone: "green" },
  discarded: { label: "Discarded", tone: "gray" },
} as const;

/**
 * Many universities at once, from the University Data Template (ADM-02):
 * download, fill in, upload, check the preview, confirm.
 */
export default async function ImportUniversitiesPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }
  const imports = await listImports();

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/admin/universities"
          className="text-sm font-medium text-primary-700"
        >
          ← All universities
        </Link>
        <h1 className="mt-2 text-xl font-bold">Import universities</h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600">
          Add or update many universities at once — with their courses, fees,
          dates, scholarships and FAQs — from the University Data Template.
        </p>
      </div>

      <ol className="grid gap-4 md:grid-cols-2">
        <li className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-heading font-semibold text-ink">
            1. Get the template
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Its Read Me sheet explains every column. A university is matched by
            its exact name: one already on the site is updated (its web address
            stays), a new one is added.
          </p>
          {/* A file download, not a page: a plain link, not <Link>. */}
          <a
            href="/admin/universities/import/template"
            download
            className="mt-3 inline-flex min-h-11 items-center rounded-md border border-primary-700 bg-white px-4 text-sm font-semibold text-primary-700 hover:bg-primary-50"
          >
            Download the template (.xlsx)
          </a>
        </li>
        <li className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-heading font-semibold text-ink">
            2. Upload it and check the preview
          </h2>
          <div className="mt-3">
            <UploadForm />
          </div>
        </li>
      </ol>

      <section aria-labelledby="history-heading">
        <h2
          id="history-heading"
          className="font-heading font-semibold text-ink"
        >
          Recent imports
        </h2>
        {imports.length === 0 ? (
          <p className="mt-2 text-sm text-gray-600">Nothing imported yet.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {imports.map((item) => (
              <li key={item.id}>
                <Link
                  href={
                    `/admin/universities/import/${item.id}` as `/admin/universities/import/${string}`
                  }
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300"
                >
                  <span>
                    <span className="block font-medium text-ink">
                      {item.fileName}
                    </span>
                    <span className="block text-sm text-gray-600">
                      {when.format(item.createdAt)} · {item.createdBy} ·{" "}
                      {item.summary.universitiesAdded +
                        item.summary.universitiesUpdated}{" "}
                      universities, {item.summary.courses} courses
                    </span>
                  </span>
                  <Badge tone={STATUS[item.status].tone}>
                    {STATUS[item.status].label}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
