import { Activity, FileClock } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { listActivity, listActivityActors } from "@/lib/audit/activity";
import {
  activityHref,
  historyHref,
  MAX_ACTIVITY_QUERY,
  parseActivityFilters,
} from "@/lib/audit/activity-filters";
import { actionVerb, ENTITY_TYPES, isEntityType } from "@/lib/audit/areas";
import { changeRows } from "@/lib/audit/display";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { STAFF_ROLE_LABELS } from "@/lib/auth/staff-schema";

export const metadata: Metadata = { title: "Activity" };

const when = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const ROLE_LABELS: Record<string, string> = {
  ...STAFF_ROLE_LABELS,
  partner: "Partner",
};

const inputClasses =
  "min-h-11 rounded-md border border-gray-300 bg-white px-3 text-[15px]";

/**
 * Who changed what, and when (A22). Newest first; every entry is permanent
 * (the database refuses edits and deletes). Admin and Super Admin only:
 * entries mention leads, which content editors never see. The filters live
 * in the address, so a view can be bookmarked or shared.
 */
export default async function ActivityPage({
  searchParams,
}: PageProps<"/admin/activity">) {
  const user = await getSignedInUser();
  // Checked here as well as in the layout: a layout isn't re-run on
  // client-side navigation.
  if (!user || !isStaff(user.role) || !can(user.role, "audit.read")) {
    notFound();
  }

  const filters = parseActivityFilters(await searchParams);
  const [log, actors] = await Promise.all([
    listActivity(filters),
    listActivityActors(),
  ]);
  const narrowed =
    filters.q ||
    filters.area ||
    filters.actor ||
    filters.from ||
    filters.to ||
    filters.entityId;
  const recordName =
    filters.entityId && log.items[0]?.entityLabel
      ? log.items[0].entityLabel
      : null;

  return (
    <div className="grid gap-4">
      <PageHeader
        icon={filters.entityId ? FileClock : Activity}
        title={
          <>
            {filters.entityId ? "History" : "Activity"}
            {recordName && (
              <span className="font-normal text-gray-600">: {recordName}</span>
            )}
          </>
        }
        description={
          <p className="max-w-3xl">
            Every change made in this panel and the partner panel: who did it,
            when, and what changed. Entries can&rsquo;t be edited or deleted.
            Students&rsquo; names and numbers are never recorded here, only lead
            codes.
          </p>
        }
      />

      {/* Plain GET, so the view is in the address. */}
      <form
        action="/admin/activity"
        method="get"
        className="flex flex-wrap items-end gap-2"
      >
        {filters.entityId && filters.area && (
          <>
            <input type="hidden" name="area" value={filters.area} />
            <input type="hidden" name="entity" value={filters.entityId} />
          </>
        )}
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">Search</span>
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="University, lead code, person…"
            maxLength={MAX_ACTIVITY_QUERY}
            className={`${inputClasses} w-64`}
          />
        </label>
        {!filters.entityId && (
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-gray-700">Area</span>
            <select
              name="area"
              defaultValue={filters.area ?? ""}
              className={inputClasses}
            >
              <option value="">Everything</option>
              {Object.entries(ENTITY_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">Person</span>
          <select
            name="actor"
            defaultValue={filters.actor ?? ""}
            className={inputClasses}
          >
            <option value="">Anyone</option>
            {actors.map((actor) => (
              <option key={actor.id} value={actor.id}>
                {actor.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">From</span>
          <input
            type="date"
            name="from"
            defaultValue={filters.from ?? ""}
            className={inputClasses}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">To</span>
          <input
            type="date"
            name="to"
            defaultValue={filters.to ?? ""}
            className={inputClasses}
          />
        </label>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-800"
        >
          Show
        </button>
        {narrowed && (
          <Link
            href="/admin/activity"
            className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary-700 hover:bg-primary-50"
          >
            Clear
          </Link>
        )}
      </form>

      <p className="text-sm text-gray-600" aria-live="polite">
        {log.total === 0
          ? "No activity"
          : `${log.total} ${log.total === 1 ? "entry" : "entries"}`}
        {narrowed ? " matching these filters." : "."}
      </p>

      {log.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
          {narrowed
            ? "Nothing matches. Try fewer filters."
            : "Nothing has been changed yet. Changes appear here as people work."}
        </div>
      ) : (
        <ol aria-label="Activity entries" className="grid gap-2">
          {log.items.map((item) => {
            const rows = changeRows(item.changes);
            return (
              <li
                key={item.id}
                className="rounded-lg border border-gray-200 bg-white p-3"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <time
                    dateTime={item.at.toISOString()}
                    className="text-gray-600"
                  >
                    {when.format(item.at)}
                  </time>
                  <span className="font-medium text-ink">{item.actorName}</span>
                  {item.actorRole && (
                    <Badge tone="gray">
                      {ROLE_LABELS[item.actorRole] ?? item.actorRole}
                    </Badge>
                  )}
                  <Badge tone="blue">
                    {isEntityType(item.entityType)
                      ? ENTITY_TYPES[item.entityType]
                      : item.entityType}
                    : {actionVerb(item.action)}
                  </Badge>
                </div>
                <p className="mt-1 text-[15px] text-ink">{item.summary}</p>

                {(rows.length > 0 || item.ip || item.entityId) && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer font-medium text-primary-700">
                      Details
                    </summary>
                    {rows.length > 0 && (
                      <table className="mt-2 w-full max-w-3xl table-fixed border-collapse text-left">
                        <thead>
                          <tr className="border-b border-gray-200 text-gray-600">
                            <th scope="col" className="w-1/4 py-1 pe-2">
                              Field
                            </th>
                            <th scope="col" className="py-1 pe-2">
                              Before
                            </th>
                            <th scope="col" className="py-1">
                              After
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row) => (
                            <tr
                              key={row.field}
                              className="border-b border-gray-100 align-top"
                            >
                              <th
                                scope="row"
                                className="py-1 pe-2 font-medium break-words text-gray-700"
                              >
                                {row.field}
                              </th>
                              {row.kind === "change" ? (
                                <>
                                  <td className="py-1 pe-2 break-words text-gray-600">
                                    {row.from}
                                  </td>
                                  <td className="py-1 break-words text-ink">
                                    {row.to}
                                  </td>
                                </>
                              ) : (
                                <td
                                  colSpan={2}
                                  className="py-1 break-words text-ink"
                                >
                                  {row.value}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    <p className="mt-2 flex flex-wrap gap-x-4 text-gray-600">
                      {item.ip && <span>From address {item.ip}</span>}
                      {item.entityId &&
                        isEntityType(item.entityType) &&
                        !filters.entityId && (
                          <Link
                            href={
                              historyHref(
                                item.entityType,
                                item.entityId,
                              ) as Route
                            }
                            className="font-medium text-primary-700 underline underline-offset-4"
                          >
                            Full history of this record
                          </Link>
                        )}
                    </p>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {log.pageCount > 1 && (
        <nav
          aria-label="Pages"
          className="flex items-center justify-between text-sm"
        >
          {log.page > 1 ? (
            <Link
              href={activityHref(filters, { page: log.page - 1 }) as Route}
              className="rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-gray-600">
            Page {log.page} of {log.pageCount}
          </span>
          {log.page < log.pageCount ? (
            <Link
              href={activityHref(filters, { page: log.page + 1 }) as Route}
              className="rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
