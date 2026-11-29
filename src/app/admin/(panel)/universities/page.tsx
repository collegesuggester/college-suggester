import { Plus, University, Upload } from "lucide-react";
import type { Metadata } from "next";

import {
  headerActionClasses,
  PageHeader,
} from "@/components/admin/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import {
  countUniversitiesByView,
  isUniversityView,
  listUniversitiesForAdmin,
  UNIVERSITY_VIEWS,
  type UniversityView,
} from "@/lib/catalogue/admin-universities";
import { UNIVERSITY_TYPE_LABELS } from "@/lib/catalogue/university-schema";

export const metadata: Metadata = { title: "Universities" };

const VIEW_LABELS: Record<UniversityView, string> = {
  all: "All",
  live: "Live",
  hidden: "Hidden",
  archived: "Archived",
};

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

/**
 * The catalogue, as the client's team manages it (ADM-02, ADM-07).
 *
 * Every university the site knows about, Live or Hidden, with archived ones in
 * their own tab. The view and search live in the address, so a list like
 * "hidden colleges in Odisha" can be bookmarked and shared.
 */
export default async function AdminUniversitiesPage({
  searchParams,
}: PageProps<"/admin/universities">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const query = await searchParams;
  const view = isUniversityView(query.view) ? query.view : "all";
  const q = typeof query.q === "string" ? query.q.slice(0, 100) : "";
  const page = Number.parseInt(String(query.page ?? "1"), 10);

  const [universities, counts] = await Promise.all([
    listUniversitiesForAdmin({
      view,
      q,
      page: Number.isFinite(page) ? page : 1,
    }),
    countUniversitiesByView(),
  ]);

  const listHref = (changes: { view?: UniversityView; page?: number }) => {
    const nextView = changes.view ?? view;
    return {
      pathname: "/admin/universities" as const,
      query: {
        ...(nextView !== "all" ? { view: nextView } : {}),
        ...(q ? { q } : {}),
        ...(changes.page && changes.page > 1 ? { page: changes.page } : {}),
      },
    };
  };

  return (
    <div>
      <PageHeader
        icon={University}
        title="Universities"
        description="Colleges students can find. New ones stay hidden until you make them live."
        actions={
          <>
            <Link
              href="/admin/universities/import"
              className={headerActionClasses.secondary}
            >
              <Upload aria-hidden="true" className="size-4" />
              Import from Excel
            </Link>
            <Link
              href="/admin/universities/new"
              className={headerActionClasses.primary}
            >
              <Plus aria-hidden="true" className="size-4" />
              Add university
            </Link>
          </>
        }
      />

      <form
        action="/admin/universities"
        method="get"
        className="mt-4 flex flex-wrap gap-2"
      >
        {view !== "all" && <input type="hidden" name="view" value={view} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={100}
          placeholder="Name, short name or city"
          aria-label="Search universities"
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
        {UNIVERSITY_VIEWS.map((value) => (
          <Link
            key={value}
            href={listHref({ view: value })}
            aria-current={view === value ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm font-medium ${
              view === value
                ? "bg-primary-700 text-white"
                : "bg-white text-gray-700 hover:bg-primary-50"
            }`}
          >
            {VIEW_LABELS[value]}
            <span className="ms-1.5 text-xs opacity-70">{counts[value]}</span>
          </Link>
        ))}
      </nav>

      {universities.items.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="font-semibold text-ink">No universities here</p>
          <p className="mt-1 text-gray-600">
            {q
              ? "Try a different search or tab."
              : view === "archived"
                ? "Nothing has been archived."
                : "Add one, or import the University Data Template."}
          </p>
        </div>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="mt-4 hidden gap-3 px-3 text-xs font-medium tracking-wide text-gray-500 uppercase lg:grid lg:grid-cols-[1fr_12rem_6rem_8rem_7rem]"
          >
            <span>University</span>
            <span>Type</span>
            <span>Courses</span>
            <span>Last verified</span>
            <span>Status</span>
          </div>

          <ul className="mt-2 grid gap-2">
            {universities.items.map((university) => (
              <li key={university.id}>
                <Link
                  href={`/admin/universities/${university.id}`}
                  className="grid gap-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 lg:grid-cols-[1fr_12rem_6rem_8rem_7rem] lg:items-center lg:gap-3"
                >
                  <span>
                    <span className="block font-medium text-ink">
                      {university.name}
                    </span>
                    <span className="block text-sm text-gray-600">
                      {university.location}
                      {university.shortName ? ` · ${university.shortName}` : ""}
                    </span>
                  </span>
                  <span className="text-sm text-gray-700">
                    {
                      UNIVERSITY_TYPE_LABELS[
                        university.type as keyof typeof UNIVERSITY_TYPE_LABELS
                      ]
                    }
                  </span>
                  <span className="text-sm text-gray-700">
                    {university.courseCount}
                    <span className="lg:hidden"> courses</span>
                  </span>
                  <span className="text-sm text-gray-700">
                    {university.lastVerifiedOn
                      ? dateFormat.format(university.lastVerifiedOn)
                      : "Not yet"}
                  </span>
                  <span>
                    {university.archived ? (
                      <Badge tone="gray">Archived</Badge>
                    ) : university.visibility === "live" ? (
                      <Badge tone="green">Live</Badge>
                    ) : (
                      <Badge tone="amber">Hidden</Badge>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {universities.pageCount > 1 && (
            <nav
              aria-label="Pages"
              className="mt-4 flex items-center justify-between gap-3 text-sm"
            >
              {universities.page > 1 ? (
                <Link
                  href={listHref({ page: universities.page - 1 })}
                  className="font-medium text-primary-700"
                >
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-gray-600">
                Page {universities.page} of {universities.pageCount}
              </span>
              {universities.page < universities.pageCount ? (
                <Link
                  href={listHref({ page: universities.page + 1 })}
                  className="font-medium text-primary-700"
                >
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
