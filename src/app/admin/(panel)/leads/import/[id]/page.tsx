import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { LEAD_FIELD_LABELS, type LeadField } from "@/lib/leads/import/columns";
import { buildPreview, loadImport } from "@/lib/leads/import/import-db";
import { listAssignablePartners } from "@/lib/partners/admin-partners";

import { ConfirmForms, MatchForm } from "../import-forms";

export const metadata: Metadata = { title: "Lead import preview" };

const when = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

/** Rows shown in a list; the counts above always cover them all. */
const SHOWN = 100;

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

/** What the sheet would do, and every row that needs fixing first. */
export default async function LeadImportPreviewPage({
  params,
}: PageProps<"/admin/leads/import/[id]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "leads.import")) {
    notFound();
  }

  const { id } = await params;
  const item = await loadImport(id);
  if (!item) notFound();

  const [preview, partners] = await Promise.all([
    buildPreview(item),
    listAssignablePartners(),
  ]);
  const { counts } = preview;
  const invalid = preview.planned.flatMap((row) =>
    row.status === "invalid" ? [row] : [],
  );
  const repeated = preview.planned.flatMap((row) =>
    row.status === "repeated" ? [row] : [],
  );
  const existing = preview.planned.flatMap((row) => {
    if (row.status !== "ok") return [];
    const hit = preview.existingByPhone.get(row.lead.phone);
    return hit ? [{ row: row.row, name: row.lead.name, ...hit }] : [];
  });

  const applied = item.status === "applied";
  const editable = item.status === "previewed";
  const canApply =
    editable &&
    preview.missing.length === 0 &&
    counts.fresh + counts.existing > 0;
  const summary = item.summary as Record<string, number | undefined>;

  return (
    <div className="grid min-w-0 gap-6">
      <div>
        <Link
          href="/admin/leads/import"
          className="text-sm font-medium text-primary-700"
        >
          ← Import leads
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
          {applied ? "What it did" : "What it would do"}
        </h2>
        <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Count
            label="New leads"
            value={applied ? (summary.created ?? 0) : counts.fresh}
          />
          <Count
            label="Already in the CRM"
            value={applied ? (summary.keptExisting ?? 0) : counts.existing}
            note="Kept as they are; the enquiry is added to their history"
          />
          <Count
            label="Kept with their partner"
            value={
              applied
                ? (summary.keptWithPartner ?? 0)
                : counts.existingWithPartner
            }
            note="Never moved to another partner"
          />
          <Count
            label="Invalid rows"
            value={applied ? (summary.invalid ?? 0) : counts.invalid}
            note="Skipped"
          />
          <Count
            label="Repeated in the sheet"
            value={applied ? (summary.repeated ?? 0) : counts.repeated}
            note="The first one is used"
          />
        </dl>
      </section>

      {preview.missing.length > 0 && editable && (
        <div
          role="alert"
          className="rounded-lg border border-red-600 bg-red-50 p-4 text-sm text-red-800"
        >
          Match the{" "}
          {preview.missing
            .map((field) => LEAD_FIELD_LABELS[field as LeadField].toLowerCase())
            .join(" and ")}{" "}
          column below. Every lead needs a name and a mobile number.
        </div>
      )}

      {editable && (
        <section aria-labelledby="match-heading">
          <h2
            id="match-heading"
            className="font-heading font-semibold text-ink"
          >
            Columns and assignment
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Each column of your sheet is matched to a field where its name was
            recognised.
            {preview.unmatched.length > 0 &&
              ` Not matched yet: ${preview.unmatched.map((column) => column.heading).join(", ")}.`}{" "}
            Change a match, then update the check.
          </p>
          <div className="mt-3 rounded-lg border border-gray-200 bg-white p-4">
            <MatchForm
              id={item.id}
              headers={item.headers}
              mapping={item.mapping}
              defaultSource={item.options.defaultSource}
              campaign={item.options.campaign ?? ""}
              partners={partners}
              selectedPartners={item.options.partnerIds}
            />
          </div>
        </section>
      )}

      {invalid.length > 0 && (
        <section
          aria-labelledby="invalid-heading"
          className="min-w-0 rounded-lg border border-amber-500 bg-amber-50 p-4"
        >
          <h2 id="invalid-heading" className="font-semibold text-amber-800">
            {invalid.length} {invalid.length === 1 ? "row" : "rows"} will be
            skipped
          </h2>
          <p className="mt-1 text-sm text-amber-800">
            Fix them in the sheet and upload it again, or import the rest now.
          </p>
          <div className="mt-3 overflow-x-auto rounded-md border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs tracking-wide text-gray-500 uppercase">
                <tr>
                  <th scope="col" className="px-3 py-2">
                    Row
                  </th>
                  <th scope="col" className="px-3 py-2">
                    What to fix
                  </th>
                </tr>
              </thead>
              <tbody>
                {invalid.slice(0, SHOWN).map((row) => (
                  <tr
                    key={row.row}
                    className="border-t border-gray-100 align-top"
                  >
                    <td className="px-3 py-2 tabular-nums">Row {row.row}</td>
                    <td className="px-3 py-2">{row.errors.join(" ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {invalid.length > SHOWN && (
            <p className="mt-2 text-sm text-amber-800">
              Showing the first {SHOWN} of {invalid.length}.
            </p>
          )}
        </section>
      )}

      {existing.length > 0 && !applied && (
        <section aria-labelledby="existing-heading" className="min-w-0">
          <h2
            id="existing-heading"
            className="font-heading font-semibold text-ink"
          >
            Already in the CRM
          </h2>
          <ul className="mt-2 grid gap-1 text-sm text-gray-700">
            {existing.slice(0, SHOWN).map((row) => (
              <li key={row.row}>
                Row {row.row}: {row.name} is{" "}
                <Link
                  href={`/admin/leads/${row.code}` as `/admin/leads/${string}`}
                  className="font-medium text-primary-700 underline underline-offset-2"
                >
                  {row.code}
                </Link>
                {row.partnerName
                  ? `, with ${row.partnerName}. They keep the student.`
                  : ", not yet assigned."}
              </li>
            ))}
          </ul>
          {existing.length > SHOWN && (
            <p className="mt-1 text-sm text-gray-600">
              Showing the first {SHOWN} of {existing.length}.
            </p>
          )}
        </section>
      )}

      {repeated.length > 0 && !applied && (
        <p className="text-sm text-gray-600">
          Repeated in the sheet (only the first is used):{" "}
          {repeated
            .slice(0, 20)
            .map((row) => `row ${row.row} = row ${row.firstRow}`)
            .join(", ")}
          {repeated.length > 20 && ", …"}.
        </p>
      )}

      {editable && <ConfirmForms id={item.id} canApply={canApply} />}

      {applied && (
        <div
          role="status"
          className="rounded-lg border border-green-600 bg-green-50 p-4"
        >
          <p className="font-semibold text-ink">
            Imported: {summary.created ?? 0} new{" "}
            {summary.created === 1 ? "lead" : "leads"},{" "}
            {summary.keptExisting ?? 0} already in the CRM (
            {summary.keptWithPartner ?? 0} kept with their partner),{" "}
            {summary.invalid ?? 0} skipped as invalid, {summary.repeated ?? 0}{" "}
            repeated in the sheet.
          </p>
          <p className="mt-1 text-sm text-gray-700">
            The new leads are in the inbox.
          </p>
          <Link
            href="/admin"
            className="mt-3 inline-block font-medium text-primary-700 underline underline-offset-2"
          >
            Go to leads
          </Link>
        </div>
      )}
    </div>
  );
}
