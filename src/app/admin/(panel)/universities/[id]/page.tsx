import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import {
  getCityNames,
  getUniversityForAdmin,
} from "@/lib/catalogue/admin-universities";
import { universityFormValues } from "@/lib/catalogue/university-form-values";
import {
  archiveRedirectOptions,
  universityPath,
} from "@/lib/catalogue/university-paths";
import { liveBlockers } from "@/lib/catalogue/university-schema";
import { getStateOptions } from "@/lib/catalogue/states";

import { ArchiveForm, RestoreForm, VisibilityForm } from "../status-forms";
import { UniversityForm } from "../university-form";

export async function generateMetadata({
  params,
}: PageProps<"/admin/universities/[id]">): Promise<Metadata> {
  const { id } = await params;
  const university = await getUniversityForAdmin(id);
  return { title: university?.name ?? "University" };
}

/** One university: its status on the website, then everything about it. */
export default async function AdminUniversityPage({
  params,
  searchParams,
}: PageProps<"/admin/universities/[id]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  const [university, states, cities, query] = await Promise.all([
    getUniversityForAdmin(id),
    getStateOptions("en"),
    getCityNames(),
    searchParams,
  ]);
  if (!university) notFound();

  const archived = university.archivedAt !== null;
  const live = university.visibility === "live";
  const blockers = liveBlockers(university);
  const publicPath = universityPath(university.slug);

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/admin/universities"
          className="text-sm font-medium text-primary-700"
        >
          ← All universities
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{university.name}</h1>
          {archived ? (
            <Badge tone="gray">Archived</Badge>
          ) : live ? (
            <Badge tone="green">Live</Badge>
          ) : (
            <Badge tone="amber">Hidden</Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-600">
          {publicPath} · {university._count.courses} courses ·{" "}
          {university._count.faqs} FAQs · {university._count.images} images
        </p>
        {query.created === "1" && (
          <p
            role="status"
            className="mt-3 rounded-md bg-green-50 p-3 text-sm text-green-800"
          >
            Added. It&rsquo;s hidden until you make it live.
          </p>
        )}
      </div>

      <section
        aria-labelledby="on-website"
        className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-5 lg:grid-cols-2"
      >
        <div className="grid content-start gap-3">
          <h2 id="on-website" className="font-heading font-semibold text-ink">
            On the website
          </h2>
          {archived ? (
            <>
              <p className="text-sm text-gray-700">
                Archived. Its page sends visitors to{" "}
                <strong>{university.redirect?.toPath ?? "—"}</strong>
                {university.redirect
                  ? ` (${university.redirect.hits} visits so far).`
                  : "."}{" "}
                Restoring brings it back as Hidden.
              </p>
              <RestoreForm id={university.id} />
            </>
          ) : (
            <>
              <p className="text-sm text-gray-700">
                {live ? (
                  <>
                    Students can see it at{" "}
                    <a
                      href={publicPath}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary-700 underline underline-offset-2"
                    >
                      {publicPath}
                    </a>
                    .
                  </>
                ) : (
                  "Hidden: only the team can see it."
                )}
              </p>
              <VisibilityForm
                id={university.id}
                live={live}
                blockers={blockers}
              />
            </>
          )}
        </div>

        {!archived && (
          <div className="grid content-start gap-3 border-t border-gray-200 pt-4 lg:border-s lg:border-t-0 lg:ps-4 lg:pt-0">
            <h2 className="font-heading font-semibold text-ink">Archive</h2>
            <p className="text-sm text-gray-700">
              Takes it off the website without losing anything. Its address
              keeps working by sending visitors somewhere close, so links from
              Google don&rsquo;t break. You can restore it any time.
            </p>
            <ArchiveForm
              id={university.id}
              options={archiveRedirectOptions({
                citySlug: university.city.slug,
                cityName: university.cityName,
                stateSlug: university.state.slug,
                stateName: university.stateName,
              })}
            />
          </div>
        )}
      </section>

      <UniversityForm
        id={university.id}
        defaults={universityFormValues({
          ...university,
          stateSlug: university.state.slug,
        })}
        states={states}
        cities={cities}
      />
    </div>
  );
}
