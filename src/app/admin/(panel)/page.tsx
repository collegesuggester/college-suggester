import {
  Archive,
  Download,
  ExternalLink,
  Inbox,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import type { Metadata } from "next";

import {
  headerActionClasses,
  PageHeader,
} from "@/components/admin/page-header";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/contact";
import {
  type AssigneeFilter,
  countLeadsByStatus,
  countUnassignedLeads,
  listLeads,
} from "@/lib/leads/admin-leads";
import { classifyLeadQuery, MAX_QUERY_LENGTH } from "@/lib/leads/lead-search";
import {
  isLeadStatus,
  LEAD_STATUSES,
  type LeadStatus,
} from "@/lib/leads/lead-status";
import {
  listAssignablePartners,
  listPartners,
} from "@/lib/partners/admin-partners";

import { AssignForm } from "./assign-form";
import { BulkRemoveForm } from "./leads/remove-forms";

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

const THIS_YEAR = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
const OTHER_YEAR = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** "17 Sept, 9:26 am" — the year only when it isn't this one. */
function whenReceived(date: Date): string {
  const sameYear =
    new Intl.DateTimeFormat("en", {
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(date) ===
    new Intl.DateTimeFormat("en", {
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date());
  return (sameYear ? THIS_YEAR : OTHER_YEAR).format(date);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseAssignee(value: unknown): AssigneeFilter | null {
  if (value === "unassigned") return "unassigned";
  return typeof value === "string" && UUID.test(value) ? value : null;
}

/**
 * The leads inbox (ADM-04).
 *
 * Newest first, because the lead that came in an hour ago is the one worth
 * calling. Every row says who is working it, and the list can be narrowed to
 * one partner or to the leads nobody has yet. The filters live in the
 * address, so a view can be bookmarked and shared.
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
  const q =
    typeof query.q === "string" ? query.q.slice(0, MAX_QUERY_LENGTH) : "";
  const searchKind = classifyLeadQuery(q).kind;
  const status = isLeadStatus(query.status) ? query.status : null;
  const assignee = parseAssignee(query.assignee);
  const archivedView = query.archived === "1";
  const page = Number.parseInt(String(query.page ?? "1"), 10);

  const canAssign = can(user.role, "leads.assign");
  const [leads, counts, unassigned, allPartners, assignable] =
    await Promise.all([
      listLeads({
        q,
        status,
        assignee,
        archived: archivedView,
        page: Number.isFinite(page) ? page : 1,
      }),
      countLeadsByStatus(),
      countUnassignedLeads(),
      listPartners(),
      canAssign ? listAssignablePartners() : Promise.resolve([]),
    ]);

  /**
   * Links keep the search, status and partner that are already on, so paging
   * and filtering don't undo each other. Built as an object rather than a
   * string so the router can type-check the address.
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
        ...(assignee ? { assignee } : {}),
        ...(archivedView ? { archived: "1" } : {}),
        ...(changes.page && changes.page > 1 ? { page: changes.page } : {}),
      },
    };
  };

  // Exports what is on screen: the same search, status and partner.
  const exportHref = `/admin/leads/export?${new URLSearchParams({
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
    ...(assignee ? { assignee } : {}),
  }).toString()}`;

  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return (
    <div>
      <PageHeader
        icon={Inbox}
        title="Leads"
        description={
          <p>
            {leads.total} shown · {total} in total
            {unassigned > 0 && (
              <>
                {" · "}
                <Link
                  href={{
                    pathname: "/admin",
                    query: { assignee: "unassigned" },
                  }}
                  className="font-medium text-amber-800 underline underline-offset-2"
                >
                  {unassigned} unassigned
                </Link>
              </>
            )}
          </p>
        }
        actions={
          can(user.role, "leads.import") && (
            <>
              <Link
                href="/admin/leads/new"
                className={headerActionClasses.primary}
              >
                <Plus aria-hidden="true" className="size-4" />
                Add a lead
              </Link>
              <Link
                href="/admin/leads/import"
                className={headerActionClasses.secondary}
              >
                <Upload aria-hidden="true" className="size-4" />
                Import leads
              </Link>
              <Link
                href={
                  archivedView
                    ? "/admin"
                    : { pathname: "/admin", query: { archived: "1" } }
                }
                className={headerActionClasses.secondary}
              >
                <Archive aria-hidden="true" className="size-4" />
                {archivedView ? "Back to the inbox" : "Archived"}
              </Link>
              <a href={exportHref} className={headerActionClasses.secondary}>
                <Download aria-hidden="true" className="size-4" />
                Export to Excel
              </a>
            </>
          )
        }
      />

      {/* Search and partner filter: plain GET, so the view is in the address. */}
      <form
        action="/admin"
        method="get"
        className="mt-5 flex flex-wrap gap-2 rounded-xl border border-gray-200 bg-white p-2 shadow-xs"
      >
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative w-full min-w-0 sm:max-w-sm sm:flex-1">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Name, mobile, email or LD- code"
            aria-label="Search leads"
            maxLength={MAX_QUERY_LENGTH}
            className="peer min-h-11 w-full rounded-lg border border-gray-200 bg-gray-50 ps-10 pe-3 text-[15px] transition-colors focus:border-primary-500 focus:bg-white focus:ring-4 focus:ring-primary-100 focus:outline-none"
          />
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-3 my-auto size-[18px] text-gray-400 peer-focus:text-primary-600"
          />
        </div>
        <select
          name="assignee"
          defaultValue={assignee ?? ""}
          aria-label="Assigned to"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 text-[15px] sm:flex-none"
        >
          <option value="">Any partner</option>
          <option value="unassigned">Unassigned ({unassigned})</option>
          {allPartners.map((partner) => (
            <option key={partner.userId} value={partner.userId}>
              {partner.code} — {partner.name} ({partner.openLeads})
              {partner.suspended ? " — suspended" : ""}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-lg bg-primary-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-800"
        >
          Search
        </button>
      </form>

      <nav
        aria-label="Filter by status"
        className="mt-4 flex flex-wrap gap-1.5"
      >
        <Link
          href={listHref({ status: null })}
          aria-current={status === null ? "page" : undefined}
          className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors ${
            status === null
              ? "bg-primary-700 text-white shadow-sm"
              : "bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-primary-50 hover:ring-primary-200"
          }`}
        >
          All
        </Link>
        {LEAD_STATUSES.map((value) => (
          <Link
            key={value}
            href={listHref({ status: value })}
            aria-current={status === value ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors ${
              status === value
                ? "bg-primary-700 text-white shadow-sm"
                : "bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-primary-50 hover:ring-primary-200"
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
        <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
          <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
            {searchKind === "tooShort" || q || status || assignee ? (
              <Search aria-hidden="true" className="size-7" />
            ) : (
              <Inbox aria-hidden="true" className="size-7" />
            )}
          </span>
          {searchKind === "tooShort" ? (
            <>
              <p className="font-semibold text-ink">Type a few more digits</p>
              <p className="mt-1 text-gray-600">
                To search by mobile number, type at least three digits.
              </p>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold text-ink">
                No leads here yet
              </p>
              <p className="mt-1 text-gray-600">
                {q || status || assignee
                  ? "Try a different search, status or partner."
                  : "Enquiries from the website will appear here as they arrive."}
              </p>
              {!(q || status || assignee) && (
                <Link
                  href={{ pathname: "/" }}
                  target="_blank"
                  rel="noopener"
                  className="mt-5 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primary-700 hover:bg-primary-50"
                >
                  Open the website
                  <ExternalLink aria-hidden="true" className="size-4" />
                </Link>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          {canAssign && !archivedView && (
            <div className="mt-4 rounded-lg border border-gray-200 bg-white p-3">
              <AssignForm formId="bulk-assign" partners={assignable} compact />
            </div>
          )}
          {canAssign && can(user.role, "leads.import") && (
            <div className="mt-2 rounded-lg border border-gray-200 bg-white p-3">
              <BulkRemoveForm archivedView={archivedView} />
            </div>
          )}

          {/* Column headings for the desktop row layout. */}
          <div
            aria-hidden="true"
            className="mt-4 hidden gap-3 px-3 text-xs font-medium tracking-wide text-gray-500 uppercase lg:grid lg:grid-cols-[1fr_10rem_7rem_6rem_10rem_8rem]"
            style={{ marginInlineStart: canAssign ? "3.25rem" : undefined }}
          >
            <span>Student</span>
            <span>Mobile</span>
            <span>Course</span>
            <span>Channel</span>
            <span>Assigned to</span>
            <span>Status</span>
          </div>

          <ul className="mt-2 grid gap-2">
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
                  className="grid flex-1 gap-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 hover:bg-primary-50/40 lg:grid-cols-[1fr_10rem_7rem_6rem_10rem_8rem] lg:items-center lg:gap-3"
                >
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                      {lead.name}
                      {lead.phoneVerified && (
                        <Badge tone="green">Verified number</Badge>
                      )}
                    </p>
                    <p className="text-xs text-gray-500">
                      {lead.code}
                      {lead.enquiryCount > 1 && (
                        <span className="ms-2 text-amber-800">
                          Enquired {lead.enquiryCount}×
                        </span>
                      )}
                    </p>
                  </div>

                  <p className="text-sm whitespace-nowrap text-gray-700 tabular-nums">
                    {formatPhone(lead.phone) ?? "—"}
                  </p>

                  <p className="truncate text-sm text-gray-600">
                    {lead.course ?? "—"}
                  </p>

                  <p className="text-sm text-gray-600">
                    {lead.sourceChannel.replace("_", " ")}
                  </p>

                  <div className="text-sm">
                    {lead.assignedPartnerName ? (
                      <>
                        <span className="text-gray-500 lg:hidden">
                          Assigned to{" "}
                        </span>
                        <span
                          className={
                            lead.assignedPartnerSuspended
                              ? "text-red-700"
                              : "text-gray-800"
                          }
                        >
                          {lead.assignedPartnerName}
                        </span>
                        <span className="block text-xs text-gray-500">
                          {lead.assignedPartnerCode}
                          {lead.assignedPartnerSuspended && (
                            <span className="ms-1 font-medium text-red-700">
                              · suspended — reassign
                            </span>
                          )}
                        </span>
                      </>
                    ) : (
                      <Badge tone="amber">Unassigned</Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2 lg:flex-col lg:items-start lg:gap-1">
                    <Badge tone={STATUS_TONES[lead.status]} dot>
                      {STATUS_LABELS[lead.status]}
                    </Badge>
                    <span className="text-xs whitespace-nowrap text-gray-500">
                      {whenReceived(lead.createdAt)}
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
