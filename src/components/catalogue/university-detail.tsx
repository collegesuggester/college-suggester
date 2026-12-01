import {
  ArrowRight,
  Award,
  BedDouble,
  BookOpenCheck,
  Briefcase,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  ExternalLink,
  Images,
  Info,
  type LucideIcon,
  MapPin,
  MessageCircleQuestion,
  School,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { MediaImage } from "@/components/media/media-image";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  formatPackage,
  formatPercent,
  formatRupees,
  universityInitials,
} from "@/lib/catalogue/format";
import { universityCoursePath } from "@/lib/catalogue/course-pages";
import type { UniversityDetail } from "@/lib/catalogue/universities";
import { cn } from "@/lib/cn";

import { AdmissionNotice } from "./admission-notice";
import { CourseOffering } from "./course-offering";
import { Facts, facts } from "./facts";

/** Admission status as a coloured dot on the dark header. */
const STATUS_DOT = {
  open: "bg-green-500",
  "opening-soon": "bg-sky-600",
  "closing-soon": "bg-gold-400",
  closed: "bg-gray-400",
} as const;

/** A section of the page: a white card with an icon beside its heading. */
function Section({
  id,
  title,
  icon: Icon,
  children,
}: {
  id: string;
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-36 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <h2 id={`${id}-heading`} className="text-xl font-bold sm:text-2xl">
          {title}
        </h2>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2 text-gray-700">
          <CircleCheck
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-green-700"
          />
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
 * Look (docs/05): the brand gradient header with the college's key facts,
 * a sticky "on this page" bar, each section as a card, and on large screens
 * a sticky "need help?" card beside them that leads to the enquiry form.
 */
export async function UniversityDetailView({
  university,
  saveButton,
}: {
  university: UniversityDetail;
  /** "Save to My colleges" (DASH-02), placed with the other actions. */
  saveButton?: ReactNode;
}) {
  const [t, tc, tHome, format] = await Promise.all([
    getTranslations("UniversityPage"),
    getTranslations("Catalogue"),
    getTranslations("HomePage"),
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

  // The few facts a family looks for first, as chips in the header.
  const headerChips = [
    university.establishedYear !== null &&
      `${t("established")} ${university.establishedYear}`,
    university.naacGrade && tc(`naac.${university.naacGrade}`),
    university.nirfRank !== null &&
      tc("nirfRank", { rank: university.nirfRank }),
    university.campusAcres !== null &&
      `${t("campusSize")}: ${t("campusAcres", { acres: university.campusAcres })}`,
  ].filter((chip): chip is string => Boolean(chip));

  return (
    <>
      <section className="relative isolate overflow-hidden text-white bg-hero">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <div className="container-page py-8 sm:py-12">
          <nav className="text-sm">
            <Link
              href="/universities"
              className="font-medium text-primary-100 hover:text-white hover:underline"
            >
              ← {t("backToList")}
            </Link>
          </nav>

          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
            {university.logo ? (
              <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-xl sm:size-24">
                <MediaImage
                  variants={university.logo}
                  alt={tc("logoAlt", { name: university.name })}
                  sizes="96px"
                  priority
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <span
                aria-hidden="true"
                className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-gold-300 to-gold-500 font-heading text-2xl font-bold text-navy-950 shadow-xl sm:size-24 sm:text-3xl"
              >
                {universityInitials(university.name)}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-balance text-white sm:text-4xl">
                {university.name}
              </h1>
              <p className="mt-2 flex items-center gap-1.5 text-primary-100">
                <MapPin aria-hidden="true" className="size-4 shrink-0" />
                {university.location}
              </p>
            </div>
          </div>

          <ul className="mt-6 flex flex-wrap gap-2 text-sm">
            <li className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium backdrop-blur-sm">
              {tc(`universityType.${university.type}`)}
            </li>
            {university.admissionStatus && (
              <li className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium backdrop-blur-sm">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 rounded-full",
                    STATUS_DOT[university.admissionStatus],
                  )}
                />
                {tc(`admissionStatus.${university.admissionStatus}`)}
              </li>
            )}
            {university.placementLevel !== null && (
              <li className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium backdrop-blur-sm">
                {tc("placementLevel")}:
                <span
                  role="img"
                  aria-label={tc("placementStars", {
                    stars: university.placementLevel,
                  })}
                  className="text-gold-400"
                >
                  {"★".repeat(university.placementLevel)}
                  <span className="text-white/30">
                    {"★".repeat(5 - university.placementLevel)}
                  </span>
                </span>
                {tc(
                  `placementName.${university.placementLevel as 1 | 2 | 3 | 4 | 5}`,
                )}
              </li>
            )}
            {headerChips.map((chip) => (
              <li
                key={chip}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium backdrop-blur-sm"
              >
                {chip}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#enquire"
              className={buttonVariants({ variant: "gold", size: "lg" })}
            >
              {tc("getCounselling")}
              <ArrowRight aria-hidden="true" className="size-5" />
            </a>
            {university.courses.length > 0 && (
              <a
                href="#courses"
                className={buttonVariants({ variant: "glass", size: "lg" })}
              >
                {t("coursesAndFees")}
              </a>
            )}
            {saveButton}
          </div>
        </div>
      </section>

      {sections.length > 1 && (
        <nav
          aria-label={t("onThisPage")}
          className="sticky top-16 z-30 border-b border-gray-200 bg-white/95 shadow-xs backdrop-blur-sm"
        >
          <ul className="container-page flex gap-1 overflow-x-auto py-2">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap text-gray-700 hover:bg-primary-50 hover:text-primary-700"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="bg-linear-to-b from-surface-alt to-white">
        <div className="container-page grid gap-6 py-8 lg:grid-cols-[1fr_320px] lg:items-start">
          <div className="grid min-w-0 gap-6">
            <Section id="overview" title={t("overview")} icon={School}>
              {university.about ? (
                <p className="whitespace-pre-line text-gray-700">
                  {university.about}
                </p>
              ) : (
                university.overviewShort && (
                  <p className="text-gray-700">{university.overviewShort}</p>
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
                  <div className="mt-3">
                    <Bullets items={university.highlights} />
                  </div>
                </div>
              )}

              {university.facilities.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-semibold text-ink">{t("facilities")}</h3>
                  <div className="mt-3">
                    <Bullets items={university.facilities} />
                  </div>
                </div>
              )}

              <p className="mt-6 text-sm">
                <a
                  href={university.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary-700 underline underline-offset-4"
                >
                  {t("officialWebsite")}
                  <ExternalLink aria-hidden="true" className="size-4" />
                </a>
              </p>
            </Section>

            {university.courses.length > 0 && (
              <Section
                id="courses"
                title={t("coursesAndFees")}
                icon={BookOpenCheck}
              >
                <AdmissionNotice className="mb-4 text-sm text-gray-600" />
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
              <Section
                id="admission"
                title={t("admissionProcess")}
                icon={ClipboardList}
              >
                <p className="whitespace-pre-line text-gray-700">
                  {university.admissionProcess}
                </p>
              </Section>
            )}

            {university.importantDates.length > 0 && (
              <Section
                id="dates"
                title={t("importantDates")}
                icon={CalendarDays}
              >
                <ul className="grid gap-3">
                  {university.importantDates.map((entry) => (
                    <li
                      key={`${entry.event}-${entry.date.toISOString()}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-alt px-4 py-3"
                    >
                      <span className="font-medium text-ink">
                        {tc(`dateEvent.${entry.event}`)}
                        {entry.notes && (
                          <span className="ms-2 font-normal text-gray-600">
                            {entry.notes}
                          </span>
                        )}
                      </span>
                      <span className="font-semibold text-primary-700">
                        {format.dateTime(entry.date, { dateStyle: "medium" })}
                        {entry.isTentative && (
                          <span className="ms-2 text-sm font-normal text-gray-500">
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
              <Section id="placements" title={t("placements")} icon={Briefcase}>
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
                    <h3 className="font-semibold text-ink">
                      {t("topRecruiters")}
                    </h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {university.topRecruiters.map((recruiter) => (
                        <li
                          key={recruiter}
                          className="rounded-full border border-gray-200 bg-white px-3 py-1 text-sm font-medium text-gray-700"
                        >
                          {recruiter}
                        </li>
                      ))}
                    </ul>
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
              <Section id="hostel" title={t("hostel")} icon={BedDouble}>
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
              <Section id="campus" title={t("campus")} icon={Images}>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {university.photos.map((photo, index) => (
                    <li key={index}>
                      <figure>
                        {/* The caption says what it shows; repeating it as alt
                            text would make screen readers read it twice. */}
                        <MediaImage
                          variants={photo.variants}
                          alt={photo.alt ? "" : t("campus")}
                          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                          className="aspect-video w-full rounded-xl bg-gray-100 object-cover"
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
              <Section
                id="campuses"
                title={t("otherCampuses")}
                icon={Building2}
              >
                <p className="text-sm text-gray-600">
                  {t("otherCampusesIntro", {
                    group: university.groupName ?? "",
                  })}
                </p>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {university.campuses.map((campus) => (
                    <li key={campus.slug}>
                      <Link
                        href={`/universities/${campus.slug}`}
                        className="block rounded-xl border border-gray-200 p-4 transition hover:border-primary-200 hover:bg-primary-50"
                      >
                        <span className="font-medium text-ink">
                          {campus.name}
                        </span>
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
              <Section id="scholarships" title={t("scholarships")} icon={Award}>
                <ul className="grid gap-4">
                  {university.scholarships.map((scholarship) => (
                    <li
                      key={scholarship.name}
                      className="rounded-xl border border-gray-200 bg-surface-alt p-4"
                    >
                      <h3 className="font-semibold text-ink">
                        {scholarship.name}
                      </h3>
                      <dl className="mt-2 grid gap-2 text-sm">
                        <div>
                          <dt className="text-gray-500">{t("criteria")}</dt>
                          <dd className="text-gray-700">
                            {scholarship.criteria}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-gray-500">{t("benefit")}</dt>
                          <dd className="text-gray-700">
                            {scholarship.benefit}
                          </dd>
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
              <Section id="faqs" title={t("faqs")} icon={MessageCircleQuestion}>
                <ul className="grid gap-3">
                  {university.faqs.map((faq) => (
                    <li key={faq.question}>
                      <details className="group rounded-xl border border-gray-200 bg-white px-4 open:border-primary-200 open:shadow-sm">
                        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                          {faq.question}
                          <ChevronDown
                            aria-hidden="true"
                            className="size-5 shrink-0 text-primary-700 transition-transform group-open:rotate-180"
                          />
                        </summary>
                        <p className="pb-4 whitespace-pre-line text-gray-700">
                          {faq.answer}
                        </p>
                      </details>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <aside className="flex gap-3 rounded-2xl border border-amber-500/50 bg-amber-50 p-5 text-sm text-gray-700">
              <Info
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-amber-800"
              />
              <div>
                <p className="font-semibold text-amber-800">
                  {t("noticeTitle")}
                </p>
                <p className="mt-1">{t("noticeBody")}</p>
              </div>
            </aside>
          </div>

          {/* Large screens: help stays in view while the student reads. */}
          <aside className="hidden lg:sticky lg:top-36 lg:block">
            <div className="relative isolate overflow-hidden rounded-2xl p-6 text-white shadow-xl bg-brand">
              <div
                aria-hidden="true"
                className="absolute inset-0 -z-10 bg-dots"
              />
              <p className="font-heading text-lg font-bold">{t("needHelp")}</p>
              <p className="mt-2 text-sm text-primary-100">
                {tHome("finalBody")}
              </p>
              <a
                href="#enquire"
                className={buttonVariants({
                  variant: "gold",
                  block: true,
                  className: "mt-5",
                })}
              >
                {tc("getCounselling")}
                <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
