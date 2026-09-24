import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { listLeadImports } from "@/lib/leads/import/admin-lead-imports";
import { listAssignablePartners } from "@/lib/partners/admin-partners";

import { UploadForm } from "./import-forms";

export const metadata: Metadata = { title: "Import leads" };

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
 * Leads collected outside the website — Instagram and Facebook ads, ad
 * vendors, phone calls, any list (LEAD-08). Admin only.
 */
export default async function ImportLeadsPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "leads.import")) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold">Import leads</h1>
        <p className="mt-2 text-gray-600">
          Your account can&rsquo;t import leads.
        </p>
      </div>
    );
  }

  const [partners, imports] = await Promise.all([
    listAssignablePartners(),
    listLeadImports(),
  ]);

  return (
    <div className="grid gap-6">
      <div>
        <Link href="/admin" className="text-sm font-medium text-primary-700">
          ← All leads
        </Link>
        <h1 className="mt-2 text-xl font-bold">Import leads</h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600">
          Bring in leads from Instagram or Facebook ads, an ad vendor, or any
          sheet. Only the name and mobile number are needed. A student already
          in the CRM is never added twice and never moves to another partner.
        </p>
      </div>

      <ol className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <li className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-heading font-semibold text-ink">
            1. Get the template
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Fill it from any source, or use your own sheet: common column names
            like &ldquo;Full Name&rdquo; and &ldquo;Contact No.&rdquo; are
            recognised, and you match the rest.
          </p>
          {/* A file download, not a page: a plain link, not <Link>. */}
          <a
            href="/admin/leads/import/template"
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
            <UploadForm partners={partners} />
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
                    `/admin/leads/import/${item.id}` as `/admin/leads/import/${string}`
                  }
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300"
                >
                  <span>
                    <span className="block font-medium text-ink">
                      {item.fileName}
                    </span>
                    <span className="block text-sm text-gray-600">
                      {when.format(item.createdAt)} · {item.createdBy} ·{" "}
                      {item.rowCount} rows
                      {item.status === "applied" &&
                        ` · ${item.created} new, ${item.keptExisting} kept as they were (${item.keptWithPartner} with their partner), ${item.invalid} invalid`}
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
