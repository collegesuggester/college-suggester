import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/contact";
import {
  APPLICATION_STATUSES,
  countApplicationsByStatus,
  isApplicationStatus,
  listApplications,
  listPartners,
} from "@/lib/partners/admin-partners";

export const metadata: Metadata = { title: "Partners" };

const STATUS_LABELS = {
  new: "New",
  on_hold: "On hold",
  approved: "Approved",
  rejected: "Rejected",
} as const;

const STATUS_TONES = {
  new: "blue",
  on_hold: "amber",
  approved: "green",
  rejected: "gray",
} as const;

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

/**
 * Partners and the applications to become one (ADM-06).
 *
 * New applications come first, because a counsellor who applied yesterday is
 * waiting for an answer.
 */
export default async function AdminPartnersPage({
  searchParams,
}: PageProps<"/admin/partners">) {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "partners.manage")) notFound();

  const query = await searchParams;
  const status = isApplicationStatus(query.status) ? query.status : "new";

  const [applications, counts, partners] = await Promise.all([
    listApplications(status),
    countApplicationsByStatus(),
    listPartners(),
  ]);

  return (
    <div className="grid gap-10">
      <section>
        <h1 className="text-xl font-bold">Partner applications</h1>

        <nav
          aria-label="Filter applications"
          className="mt-4 flex flex-wrap gap-1"
        >
          {APPLICATION_STATUSES.map((value) => (
            <Link
              key={value}
              href={{ pathname: "/admin/partners", query: { status: value } }}
              aria-current={status === value ? "page" : undefined}
              className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm font-medium ${
                status === value
                  ? "bg-primary-700 text-white"
                  : "bg-white text-gray-700 hover:bg-primary-50"
              }`}
            >
              {STATUS_LABELS[value]}
              {counts[value] ? (
                <span className="ms-1.5 text-xs opacity-70">
                  {counts[value]}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        {applications.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center text-gray-600">
            No {STATUS_LABELS[status].toLowerCase()} applications.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {applications.map((application) => (
              <li key={application.id}>
                <Link
                  href={`/admin/partners/applications/${application.id}`}
                  className="grid gap-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 lg:grid-cols-[1fr_10rem_14rem_9rem] lg:items-center lg:gap-3"
                >
                  <div>
                    <p className="font-medium text-ink">{application.name}</p>
                    <p className="text-xs text-gray-500">{application.city}</p>
                  </div>
                  <p className="text-sm text-gray-700 tabular-nums">
                    {formatPhone(application.phone)}
                  </p>
                  <p className="truncate text-sm text-gray-600">
                    {application.email}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={STATUS_TONES[application.status]} dot>
                      {STATUS_LABELS[application.status]}
                    </Badge>
                    <span className="text-xs text-gray-500">
                      {dateFormat.format(application.createdAt)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-xl font-bold">Partners</h2>
        {partners.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center text-gray-600">
            No partners yet. Approve an application to create the first one.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {partners.map((partner) => (
              <li key={partner.code}>
                <Link
                  href={`/admin/partners/${partner.code}`}
                  className="grid gap-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 lg:grid-cols-[6rem_1fr_8rem_10rem] lg:items-center lg:gap-3"
                >
                  <p className="text-sm font-semibold text-ink">
                    {partner.code}
                  </p>
                  <p className="text-sm text-gray-800">{partner.name}</p>
                  <p className="text-sm text-gray-600">
                    {partner.openLeads}{" "}
                    {partner.openLeads === 1 ? "lead" : "leads"}
                  </p>
                  <div>
                    {partner.suspended ? (
                      <Badge tone="gray" dot>
                        Suspended
                      </Badge>
                    ) : (
                      <Badge tone="green" dot>
                        Active
                      </Badge>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
