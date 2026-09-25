import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { MediaImage } from "@/components/media/media-image";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import {
  formatPackage,
  formatPercent,
  formatRupees,
} from "@/lib/catalogue/format";
import { universityCoursePath } from "@/lib/catalogue/course-pages";
import type { UniversityDetail } from "@/lib/catalogue/universities";

import { AdmissionNotice } from "./admission-notice";
import { CourseOffering } from "./course-offering";
import { Facts, facts } from "./facts";

const STATUS_TONE = {
  open: "green",
  "opening-soon": "blue",
  "closing-soon": "amber",
  closed: "gray",
} as const;

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-32 border-t border-gray-200 pt-8">
      <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2 text-gray-700">
          <span aria-hidden="true" className="text-primary-700">
            •
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

/**
 * One university page (UNI-01, UNI-02).
 *
 * A section only exists when there is something in it. The client fills the
 * catalogue in over time, so a half-filled college shows fewer sections rather
 * than a page full of empty headings — and nothing here is estimated or filled
 * in on the college's behalf.
 *
 * The repeated "Need help choosing this university?" call to action and the
 * inline inquiry form (UNI-03, UNI-04) arrive with the lead form.
 */
export async function UniversityDetailView({
  university,
}: {
  university: UniversityDetail;
}) {
  const [t, tc, format] = await Promise.all([
    getTranslations("UniversityPage"),
    getTranslations("Catalogue"),
    getFormatter(),
  ]);

  const hasPlacements =
    university.placementPercent !== null ||
    university.highestPackageLpa !== null ||
    university.averagePackageLpa !== null ||
    university.medianPackageLpa !== null ||
    university.topRecruiters.length > 0;

  // Including "no hostel": knowing there is none is useful to a family too.
  const hasHostel = university.hostel !== null;

  const sections = [
    { id: "overview", title: t("overview"), show: true },
    {
      id: "courses",
      title: t("coursesAndFees"),
      show: university.courses.length > 0,
    },
    {
      id: "admission",
      title: t("admissionProcess"),
      show: Boolean(university.admissionProcess),
    },
    {
      id: "dates",
      title: t("importantDates"),
      show: university.importantDates.length > 0,
    },
    { id: "placements", title: t("placements"), show: hasPlacements },
    { id: "hostel", title: t("hostel"), show: hasHostel },
    { id: "campus", title: t("campus"), show: university.photos.length > 0 },
    {
      id: "scholarships",
      title: t("scholarships"),
      show: university.scholarships.length > 0,
    },
    {
      id: "campuses",
      title: t("otherCampuses"),
      show: university.campuses.length > 0,
    },
    { id: "faqs", title: t("faqs"), show: university.faqs.length > 0 },
  ].filter((section) => section.show);

  const overviewFacts = facts([
    university.establishedYear !== null && {
      label: t("established"),
      value: String(university.establishedYear),
    },
    {
      label: t("campusSize"),
      value:
        university.campusAcres !== null
          ? t("campusAcres", { acres: university.campusAcres })
          : null,
    },
    university.approvals.length > 0 && {
      label: t("approvals"),
      value: university.approvals.join(", "),
    },
    Boolean(university.otherRankings) && {
      label: t("otherRankings"),
      value: university.otherRankings,
    },
  ]);

  return (
    <div className="container-page py-8">
      <nav className="text-sm">
        <Link href="/universities" className="text-primary-700 hover:underline">
          ← {t("backToList")}
        </Link>
      </nav>

      <header className="mt-4">
        <div className="flex items-center gap-4">
          {university.logo && (
            <div className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white p-1.5 sm:size-20">
              <MediaImage
                variants={university.logo}
                alt={tc("logoAlt", { name: university.name })}
                sizes="80px"
                priority
                className="max-h-full max-w-full object-contain"
              />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">
              {university.name}
            </h1>
            <p className="mt-1 text-gray-600">{university.location}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="blue">{tc(`universityType.${university.type}`)}</Badge>
          {university.admissionStatus && (
            <Badge tone={STATUS_TONE[university.admissionStatus]} dot>
              {tc(`admissionStatus.${university.admissionStatus}`)}
            </Badge>
          )}
          {university.nirfRank !== null && (
            <Badge tone="indigo">
              {tc("nirfRank", { rank: university.nirfRank })}
            </Badge>
          )}
          {university.naacGrade && (
            <Badge tone="sky">{tc(`naac.${university.naacGrade}`)}</Badge>
          )}
        </div>
      </header>

      {sections.length > 1 && (
        <nav
          aria-label={t("onThisPage")}
          className="sticky top-16 z-30 -mx-4 mt-6 overflow-x-auto border-y border-gray-200 bg-white px-4"
        >
          <ul className="flex gap-1 py-2">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap text-gray-700 hover:bg-primary-50 hover:text-primary-700"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mt-8 grid gap-8">
        <section id="overview" className="scroll-mt-32">
          <h2 className="text-xl font-bold sm:text-2xl">{t("overview")}</h2>
          {university.about ? (
            <p className="mt-4 whitespace-pre-line text-gray-700">
              {university.about}
            </p>
          ) : (
            university.overviewShort && (
              <p className="mt-4 text-gray-700">{university.overviewShort}</p>
            )
          )}

          {overviewFacts.length > 0 && (
            <div className="mt-6">
              <Facts items={overviewFacts} />
            </div>
          )}

          {university.highlights.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold text-ink">{t("highlights")}</h3>
              <div className="mt-2">
                <Bullets items={university.highlights} />
              </div>
            </div>
          )}

          {university.facilities.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold text-ink">{t("facilities")}</h3>
              <div className="mt-2">
                <Bullets items={university.facilities} />
              </div>
            </div>
          )}

          <p className="mt-6 text-sm">
            <a
              href={university.websiteUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="text-primary-700 underline underline-offset-4"
            >
              {t("officialWebsite")}
            </a>
          </p>
        </section>

        {university.courses.length > 0 && (
          <Section id="courses" title={t("coursesAndFees")}>
            <AdmissionNotice className="mb-3 text-sm text-gray-600" />
            <ul className="grid gap-4">
              {university.courses.map((course) => (
                <li key={`${course.courseSlug}-${course.specialisation}`}>
                  <CourseOffering
                    course={course}
                    href={universityCoursePath(
                      university.slug,
                      course.courseSlug,
                    )}
                  />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {university.admissionProcess && (
          <Section id="admission" title={t("admissionProcess")}>
            <p className="whitespace-pre-line text-gray-700">
              {university.admissionProcess}
            </p>
          </Section>
        )}

        {university.importantDates.length > 0 && (
          <Section id="dates" title={t("importantDates")}>
            <ul className="grid gap-3">
              {university.importantDates.map((entry) => (
                <li
                  key={`${entry.event}-${entry.date.toISOString()}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gray-100 pb-2"
                >
                  <span className="font-medium text-ink">
                    {tc(`dateEvent.${entry.event}`)}
                    {entry.notes && (
                      <span className="ms-2 font-normal text-gray-600">
                        {entry.notes}
                      </span>
                    )}
                  </span>
                  <span className="text-gray-700">
                    {format.dateTime(entry.date, { dateStyle: "medium" })}
                    {entry.isTentative && (
                      <span className="ms-2 text-sm text-gray-500">
                        ({t("tentative")})
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {hasPlacements && (
          <Section id="placements" title={t("placements")}>
            <Facts
              items={facts([
                university.placementPercent !== null && {
                  label: t("placementRate"),
                  value: formatPercent(university.placementPercent),
                },
                university.highestPackageLpa !== null && {
                  label: t("highestPackage"),
                  value: formatPackage(university.highestPackageLpa),
                },
                university.averagePackageLpa !== null && {
                  label: t("averagePackage"),
                  value: formatPackage(university.averagePackageLpa),
                },
                university.medianPackageLpa !== null && {
                  label: t("medianPackage"),
                  value: formatPackage(university.medianPackageLpa),
                },
              ])}
            />

            {university.topRecruiters.length > 0 && (
              <div className="mt-6">
                <h3 className="font-semibold text-ink">{t("topRecruiters")}</h3>
                <p className="mt-2 text-gray-700">
                  {university.topRecruiters.join(" · ")}
                </p>
              </div>
            )}

            {university.placementYear !== null && (
              <p className="mt-4 text-sm text-gray-500">
                {t("placementYear", { year: university.placementYear })}
              </p>
            )}
          </Section>
        )}

        {hasHostel && (
          <Section id="hostel" title={t("hostel")}>
            <Facts
              items={facts([
                university.hostel && {
                  label: t("hostel"),
                  value: tc(`hostel.${university.hostel}`),
                },
                (university.hostelFeeMin ?? university.hostelFeeMax) !==
                  null && {
                  label: t("hostelFee"),
                  value: [university.hostelFeeMin, university.hostelFeeMax]
                    .filter((fee): fee is number => fee !== null)
                    .map((fee) => formatRupees(fee))
                    .join(" – "),
                },
              ])}
            />
          </Section>
        )}

        {university.photos.length > 0 && (
          <Section id="campus" title={t("campus")}>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {university.photos.map((photo, index) => (
                <li key={index}>
                  <figure>
                    {/* The caption says what it shows; repeating it as alt
                        text would make screen readers read it twice. */}
                    <MediaImage
                      variants={photo.variants}
                      alt={photo.alt ? "" : t("campus")}
                      sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                      className="aspect-video w-full rounded-lg bg-gray-100 object-cover"
                    />
                    {photo.alt && (
                      <figcaption className="mt-1.5 text-sm text-gray-600">
                        {photo.alt}
                      </figcaption>
                    )}
                  </figure>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {university.campuses.length > 0 && (
          <Section id="campuses" title={t("otherCampuses")}>
            <p className="text-sm text-gray-600">
              {t("otherCampusesIntro", { group: university.groupName ?? "" })}
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {university.campuses.map((campus) => (
                <li key={campus.slug}>
                  <Link
                    href={`/universities/${campus.slug}`}
                    className="block rounded-lg border border-gray-200 p-3 hover:border-primary-300 hover:bg-primary-50"
                  >
                    <span className="font-medium text-ink">{campus.name}</span>
                    {campus.location && (
                      <span className="block text-sm text-gray-600">
                        {campus.location}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {university.scholarships.length > 0 && (
          <Section id="scholarships" title={t("scholarships")}>
            <ul className="grid gap-4">
              {university.scholarships.map((scholarship) => (
                <li
                  key={scholarship.name}
                  className="rounded-lg border border-gray-200 p-4"
                >
                  <h3 className="font-semibold text-ink">{scholarship.name}</h3>
                  <dl className="mt-2 grid gap-2 text-sm">
                    <div>
                      <dt className="text-gray-500">{t("criteria")}</dt>
                      <dd className="text-gray-700">{scholarship.criteria}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500">{t("benefit")}</dt>
                      <dd className="text-gray-700">{scholarship.benefit}</dd>
                    </div>
                    {scholarship.applicableCourses && (
                      <div>
                        <dt className="text-gray-500">
                          {t("applicableCourses")}
                        </dt>
                        <dd className="text-gray-700">
                          {scholarship.applicableCourses}
                        </dd>
                      </div>
                    )}
                    {scholarship.howToApply && (
                      <div>
                        <dt className="text-gray-500">{t("howToApply")}</dt>
                        <dd className="text-gray-700">
                          {scholarship.howToApply}
                        </dd>
                      </div>
                    )}
                  </dl>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {university.faqs.length > 0 && (
          <Section id="faqs" title={t("faqs")}>
            <ul className="grid gap-2">
              {university.faqs.map((faq) => (
                <li
                  key={faq.question}
                  className="rounded-lg border border-gray-200"
                >
                  <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 font-medium text-ink [&::-webkit-details-marker]:hidden">
                      {faq.question}
                      <span
                        aria-hidden="true"
                        className="text-gray-500 transition-transform group-open:rotate-180"
                      >
                        ▾
                      </span>
                    </summary>
                    <p className="px-4 pb-4 whitespace-pre-line text-gray-700">
                      {faq.answer}
                    </p>
                  </details>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <aside className="rounded-lg bg-surface-alt p-4 text-sm text-gray-600">
          <p className="font-semibold text-ink">{t("noticeTitle")}</p>
          <p className="mt-1">{t("noticeBody")}</p>
        </aside>
      </div>
    </div>
  );
}
