import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getImport } from "@/lib/catalogue/import/admin-imports";

import { ConfirmForms } from "../import-forms";

export const metadata: Metadata = { title: "Import preview" };

const when = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

function Count({
  label,
  value,
  note,
}: {
  label: string;
  value: number;
  note?: string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <dt className="text-sm text-gray-600">{label}</dt>
      <dd className="text-2xl font-bold text-ink tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-gray-500">{note}</dd>}
    </div>
  );
}

/** What the file would do, and everything that needs fixing first. */
export default async function ImportPreviewPage({
  params,
}: PageProps<"/admin/universities/import/[id]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  const item = await getImport(id);
  if (!item) notFound();

  const errors = item.issues.filter((issue) => issue.level === "error");
  const warnings = item.issues.filter((issue) => issue.level === "warning");
  const { summary } = item;
  const replaced = [
    summary.replaced.dates && `${summary.replaced.dates} dates`,
    summary.replaced.scholarships &&
      `${summary.replaced.scholarships} scholarships`,
    summary.replaced.faqs && `${summary.replaced.faqs} FAQs`,
  ].filter(Boolean);

  return (
    <div className="grid min-w-0 gap-6">
      <div>
        <Link
          href="/admin/universities/import"
          className="text-sm font-medium text-primary-700"
        >
          ← Import universities
        </Link>
        <h1 className="mt-2 text-xl font-bold">{item.fileName}</h1>
        <p className="mt-1 text-sm text-gray-600">
          Checked {when.format(item.createdAt)} by {item.createdBy}
          {item.appliedAt && ` · imported ${when.format(item.appliedAt)}`}
          {item.status === "discarded" && " · discarded"}
        </p>
      </div>

      <section aria-labelledby="summary-heading">
        <h2
          id="summary-heading"
          className="font-heading font-semibold text-ink"
        >
          {item.status === "applied" ? "What it did" : "What it would do"}
        </h2>
        <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Count label="New universities" value={summary.universitiesAdded} />
          <Count
            label="Updated universities"
            value={summary.universitiesUpdated}
          />
          <Count
            label="Courses"
            value={summary.courses}
            note={`${summary.coursesLive} shown to students`}
          />
          <Count label="Dates" value={summary.dates} />
          <Count label="Scholarships" value={summary.scholarships} />
          <Count label="FAQs" value={summary.faqs} />
        </dl>
        <p className="mt-2 text-sm text-gray-600">
          {summary.universitiesLive} of the universities in the file are marked
          Live and will be shown to students.
          {replaced.length > 0 &&
            ` For universities in the file, their existing ${replaced.join(", ")} are replaced by the file's.`}
        </p>
      </section>

      {errors.length > 0 && (
        <section
          aria-labelledby="errors-heading"
          className="min-w-0 rounded-lg border border-red-600 bg-red-50 p-4"
        >
          <h2 id="errors-heading" className="font-semibold text-red-800">
            {errors.length} {errors.length === 1 ? "problem" : "problems"} to
            fix before anything can be imported
          </h2>
          <p className="mt-1 text-sm text-red-800">
            Fix these in the file, save it, and upload it again. Nothing has
            been saved.
          </p>
          <IssueTable issues={errors} />
        </section>
      )}

      {warnings.length > 0 && (
        <section
          aria-labelledby="warnings-heading"
          className="min-w-0 rounded-lg border border-amber-500 bg-amber-50 p-4"
        >
          <h2 id="warnings-heading" className="font-semibold text-amber-800">
            {warnings.length} {warnings.length === 1 ? "note" : "notes"}
          </h2>
          <p className="mt-1 text-sm text-amber-800">
            These don&rsquo;t stop the import.
          </p>
          <IssueTable issues={warnings} />
        </section>
      )}

      {item.status === "previewed" && (
        <ConfirmForms id={item.id} canApply={errors.length === 0} />
      )}

      {item.status === "applied" && (
        <div
          role="status"
          className="rounded-lg border border-green-600 bg-green-50 p-4"
        >
          <p className="font-semibold text-ink">
            Imported. Everything in the file is now in the catalogue.
          </p>
          <p className="mt-1 text-sm text-gray-700">
            Universities marked Live are on the website now. Add their logos and
            photos in each university&rsquo;s Images tab.
          </p>
          <Link
            href="/admin/universities"
            className="mt-3 inline-block font-medium text-primary-700 underline underline-offset-2"
          >
            Go to universities
          </Link>
        </div>
      )}
    </div>
  );
}

function IssueTable({
  issues,
}: {
  issues: {
    sheet: string;
    row: number;
    column: string | null;
    message: string;
  }[];
}) {
  return (
    <div className="mt-3 overflow-x-auto rounded-md border border-gray-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-50 text-xs tracking-wide text-gray-500 uppercase">
          <tr>
            <th scope="col" className="px-3 py-2">
              Sheet
            </th>
            <th scope="col" className="px-3 py-2">
              Row
            </th>
            <th scope="col" className="px-3 py-2">
              Column
            </th>
            <th scope="col" className="px-3 py-2">
              What to fix
            </th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue, index) => (
            <tr key={index} className="border-t border-gray-100 align-top">
              <td className="px-3 py-2 whitespace-nowrap">{issue.sheet}</td>
              <td className="px-3 py-2 tabular-nums">{issue.row || "—"}</td>
              <td className="px-3 py-2">{issue.column ?? "—"}</td>
              <td className="px-3 py-2 text-gray-800">{issue.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
