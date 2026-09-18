import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/contact";
import { countLeadsByStatus, listLeads } from "@/lib/leads/admin-leads";
import { listAssignablePartners } from "@/lib/partners/admin-partners";

import { AssignForm } from "./assign-form";
import {
  isLeadStatus,
  LEAD_STATUSES,
  type LeadStatus,
} from "@/lib/leads/lead-status";

export const metadata: Metadata = { title: "Leads" };

const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  interested: "Interested",
  follow_up: "Follow up",
  subscription_purchased: "Paid",
  admission_processing: "In progress",
  admission_completed: "Admitted",
  not_interested: "Not interested",
};

const STATUS_TONES: Record<LeadStatus, "blue" | "green" | "amber" | "gray"> = {
  new: "blue",
  contacted: "gray",
  interested: "amber",
  follow_up: "amber",
  subscription_purchased: "green",
  admission_processing: "green",
  admission_completed: "green",
  not_interested: "gray",
};

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

/**
 * The leads inbox (ADM-04).
 *
 * Newest first, because the lead that came in an hour ago is the one worth
 * calling. The filters live in the address, so "new leads" can be bookmarked
 * and shared between the people working them.
 */
export default async function AdminLeadsPage({
  searchParams,
}: PageProps<"/admin">) {
  const user = await getSignedInUser();

  // Content editors work on the catalogue and never see students' details.
  // Checked here as well as in the layout: a layout is not re-run on
  // client-side navigation, and partners hold "leads.read" for their own leads.
  if (!user || !isStaff(user.role) || !can(user.role, "leads.read")) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold">Leads</h1>
        <p className="mt-2 text-gray-600">
          Your account doesn&rsquo;t have access to leads.
        </p>
      </div>
    );
  }

  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.slice(0, 100) : "";
  const status = isLeadStatus(query.status) ? query.status : null;
  const page = Number.parseInt(String(query.page ?? "1"), 10);

  const canAssign = can(user.role, "leads.assign");
  const [leads, counts, partners] = await Promise.all([
    listLeads({ q, status, page: Number.isFinite(page) ? page : 1 }),
    countLeadsByStatus(),
    canAssign ? listAssignablePartners() : Promise.resolve([]),
  ]);

  /**
   * Links keep the search and status that are already on, so paging and
   * filtering don't undo each other. Built as an object rather than a string
   * so the router can type-check the address.
   */
  const listHref = (
    changes: {
      status?: LeadStatus | null;
      page?: number;
    } = {},
  ) => {
    const nextStatus = changes.status === undefined ? status : changes.status;
    return {
      pathname: "/admin" as const,
      query: {
        ...(q ? { q } : {}),
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(changes.page && changes.page > 1 ? { page: changes.page } : {}),
      },
    };
  };

  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-xl font-bold">Leads</h1>
        <p className="text-sm text-gray-600">
          {leads.total} shown · {total} in total
        </p>
      </div>

      <form action="/admin" method="get" className="mt-4 flex flex-wrap gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Name, mobile number or LD- code"
          aria-label="Search leads"
          className="min-h-11 w-full max-w-sm rounded-md border border-gray-300 bg-white px-3 text-[15px]"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-800"
        >
          Search
        </button>
      </form>

      <nav aria-label="Filter by status" className="mt-4 flex flex-wrap gap-1">
        <Link
          href={listHref({ status: null })}
          aria-current={status === null ? "page" : undefined}
          className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm font-medium ${
            status === null
              ? "bg-primary-700 text-white"
              : "bg-white text-gray-700 hover:bg-primary-50"
          }`}
        >
          All
        </Link>
        {LEAD_STATUSES.map((value) => (
          <Link
            key={value}
            href={listHref({ status: value })}
            aria-current={status === value ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm font-medium ${
              status === value
                ? "bg-primary-700 text-white"
                : "bg-white text-gray-700 hover:bg-primary-50"
            }`}
          >
            {STATUS_LABELS[value]}
            {counts[value] ? (
              <span className="ms-1.5 text-xs opacity-70">{counts[value]}</span>
            ) : null}
          </Link>
        ))}
      </nav>

      {leads.items.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="font-semibold text-ink">No leads here yet</p>
          <p className="mt-1 text-gray-600">
            {q || status
              ? "Try a different search or status."
              : "Enquiries from the website will appear here as they arrive."}
          </p>
        </div>
      ) : (
        <>
          {canAssign && (
            <div className="mt-4 rounded-lg border border-gray-200 bg-white p-3">
              <AssignForm formId="bulk-assign" partners={partners} compact />
            </div>
          )}
          <ul className="mt-4 grid gap-2">
            {leads.items.map((lead) => (
              <li key={lead.code} className="flex items-stretch gap-2">
                {canAssign && (
                  // Joins the bulk form above through the `form` attribute.
                  <label className="flex min-w-11 items-center justify-center rounded-lg border border-gray-200 bg-white">
                    <span className="sr-only">Select {lead.name}</span>
                    <input
                      type="checkbox"
                      name="codes"
                      value={lead.code}
                      form="bulk-assign"
                      className="size-4"
                    />
                  </label>
                )}
                {/* One markup for both: a card on a phone, a row on a desktop. */}
                <Link
                  href={`/admin/leads/${lead.code}`}
                  className="grid flex-1 gap-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 hover:bg-primary-50/40 lg:grid-cols-[1fr_11rem_9rem_9rem_10rem] lg:items-center lg:gap-3"
                >
                  <div>
                    <p className="font-medium text-ink">{lead.name}</p>
                    <p className="text-xs text-gray-500">
                      {lead.code}
                      {lead.enquiryCount > 1 && (
                        <span className="ms-2 text-amber-800">
                          Enquired {lead.enquiryCount}×
                        </span>
                      )}
                    </p>
                  </div>

                  <p className="text-sm text-gray-700 tabular-nums">
                    {formatPhone(lead.phone) ?? "—"}
                  </p>

                  <p className="text-sm text-gray-600">{lead.course ?? "—"}</p>

                  <p className="text-sm text-gray-600">
                    {lead.sourceChannel.replace("_", " ")}
                  </p>

                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={STATUS_TONES[lead.status]} dot>
                      {STATUS_LABELS[lead.status]}
                    </Badge>
                    <span className="text-xs text-gray-500">
                      {dateFormat.format(lead.createdAt)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {leads.pageCount > 1 && (
        <nav
          aria-label="Pages"
          className="mt-6 flex items-center justify-between text-sm"
        >
          {leads.page > 1 ? (
            <Link
              href={listHref({ page: leads.page - 1 })}
              className="rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-gray-600">
            Page {leads.page} of {leads.pageCount}
          </span>
          {leads.page < leads.pageCount ? (
            <Link
              href={listHref({ page: leads.page + 1 })}
              className="rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
