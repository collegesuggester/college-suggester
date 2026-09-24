import type { Metadata, Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { UniversityCard } from "@/components/catalogue/university-card";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { durationRange, percentRange } from "@/lib/catalogue/course-pages";
import { findRedirect } from "@/lib/content/redirects";
import { getCourseDetail } from "@/lib/catalogue/courses";
import { formatFeeRange } from "@/lib/catalogue/format";
import { searchUniversities } from "@/lib/catalogue/universities";
import { EMPTY_FILTERS, toUrlValue } from "@/lib/catalogue/university-filters";

type StudyModeKey = "full-time" | "part-time" | "online" | "distance";

/** How many colleges the page shows before "See all". */
const TOP_COLLEGES = 6;

/**
 * One course (CRS-02), in the order the client asked for: overview,
 * eligibility, top colleges, fees, career, admission, then a counsellor.
 * The facts come from the colleges that offer it — a range is shown only
 * where colleges have published the figure.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/courses/[category]/[course]">): Promise<Metadata> {
  const { locale, category, course: slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const found = await getCourseDetail(category, slug, locale);
  if (!found?.course) return {};
  const { course } = found;

  const t = await getTranslations({ locale, namespace: "Courses" });
  const path = `/courses/${category}/${slug}`;
  return {
    title: course.seoTitle ?? t("metaCourse", { course: course.name }),
    description:
      course.seoDescription ??
      t("metaCourseDescription", {
        course: course.name,
        count: course.stats.collegeCount,
      }),
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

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

export default async function CoursePage({
  params,
  searchParams,
}: PageProps<"/[locale]/courses/[category]/[course]">) {
  const { locale, category, course: slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const found = await getCourseDetail(category, slug, locale);
  if (!found) {
    // An archived course sends its visitors on, permanently, so links from
    // Google keep working (ADM-09). Anything else is a real 404.
    const target = await findRedirect(`/courses/${category}/${slug}`);
    if (target) permanentRedirect(localizedPath(locale, target) as Route);
    notFound();
  }
  if (found.course === null) {
    // The course lives in another category: one real address per page.
    permanentRedirect(localizedPath(locale, found.redirectTo) as Route);
  }
  const { course } = found;

  const [t, tUniversity, tCatalogue, colleges] = await Promise.all([
    getTranslations("Courses"),
    getTranslations("UniversityPage"),
    getTranslations("Catalogue"),
    searchUniversities({ ...EMPTY_FILTERS, course: course.slug }, locale),
  ]);
  const { stats } = course;

  const duration =
    durationRange(stats.durationMin, stats.durationMax) ??
    (course.typicalDurationYears !== null
      ? String(course.typicalDurationYears)
      : null);
  const facts = [
    { label: t("levelLabel"), value: t(`level.${course.level}`) },
    duration && {
      label: tUniversity("duration"),
      value: tUniversity("durationYears", { years: duration }),
    },
    formatFeeRange(stats.feeMin, stats.feeMax) && {
      label: t("feeRange"),
      value: formatFeeRange(stats.feeMin, stats.feeMax),
    },
    percentRange(stats.percentMin, stats.percentMax) && {
      label: t("minPercentRange"),
      value: percentRange(stats.percentMin, stats.percentMax),
    },
    stats.modes.length > 0 && {
      label: t("modes"),
      value: stats.modes
        .map((mode) =>
          tCatalogue(`studyMode.${toUrlValue(mode) as StudyModeKey}`),
        )
        .join(", "),
    },
    stats.exams.length > 0 && {
      label: tUniversity("entranceExams"),
      value: stats.exams.join(", "),
    },
  ].filter(
    (fact): fact is { label: string; value: string } =>
      Boolean(fact) && Boolean((fact as { value?: string }).value),
  );

  const path = `/courses/${course.categorySlug}/${course.slug}`;

  return (
    <>
      <div className="container-page py-8">
        <nav className="flex flex-wrap gap-x-2 text-sm">
          <Link href="/courses" className="text-primary-700 hover:underline">
            {t("backToCourses")}
          </Link>
          <span aria-hidden="true" className="text-gray-400">
            /
          </span>
          <Link
            href={`/courses/${course.categorySlug}`}
            className="text-primary-700 hover:underline"
          >
            {course.categoryName}
          </Link>
        </nav>

        <header className="mt-4">
          <h1 className="text-2xl font-bold sm:text-3xl">{course.name}</h1>
          {course.shortDescription && (
            <p className="mt-2 max-w-2xl text-gray-700">
              {course.shortDescription}
            </p>
          )}
          <p className="mt-1 text-gray-600">
            {t("collegeCount", { count: stats.collegeCount })}
          </p>
        </header>

        {facts.length > 0 && (
          <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {facts.map((fact) => (
              <div
                key={fact.label}
                className="rounded-lg border border-gray-200 bg-white p-3"
              >
                <dt className="text-sm text-gray-500">{fact.label}</dt>
                <dd className="mt-0.5 font-semibold text-ink">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-8 grid gap-8">
          {course.overview && (
            <Section id="overview" title={t("aboutCourse")}>
              <p className="whitespace-pre-line text-gray-700">
                {course.overview}
              </p>
            </Section>
          )}

          {course.eligibilitySummary && (
            <Section id="eligibility" title={tUniversity("eligibility")}>
              <p className="whitespace-pre-line text-gray-700">
                {course.eligibilitySummary}
              </p>
            </Section>
          )}

          <Section
            id="colleges"
            title={t("collegesOffering", { course: course.name })}
          >
            {colleges.total === 0 ? (
              <p className="text-gray-600">{t("noCollegesYet")}</p>
            ) : (
              <>
                <ul className="grid gap-4 lg:grid-cols-2">
                  {colleges.items.slice(0, TOP_COLLEGES).map((university) => (
                    <li key={university.slug}>
                      <UniversityCard university={university} />
                    </li>
                  ))}
                </ul>
                {colleges.total > TOP_COLLEGES && (
                  <Link
                    href={`/universities?course=${course.slug}`}
                    className={`${buttonVariants({ variant: "outline" })} mt-4`}
                  >
                    {t("seeAllColleges", { count: colleges.total })}
                  </Link>
                )}
              </>
            )}
          </Section>

          {course.careerScope && (
            <Section id="career" title={t("careerScope")}>
              <p className="whitespace-pre-line text-gray-700">
                {course.careerScope}
              </p>
            </Section>
          )}

          {course.admissionProcess && (
            <Section id="admission" title={tUniversity("admissionProcess")}>
              <p className="whitespace-pre-line text-gray-700">
                {course.admissionProcess}
              </p>
            </Section>
          )}

          <p className="text-sm text-gray-500">{tUniversity("noticeBody")}</p>
        </div>
      </div>

      <section
        id="enquire"
        className="scroll-mt-32 border-t border-gray-200 bg-surface-alt"
      >
        <div className="container-page grid gap-6 py-10 lg:grid-cols-[1fr_480px] lg:items-center">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">{t("needHelp")}</h2>
            <p className="mt-2 max-w-md text-gray-600">{t("needHelpBody")}</p>
          </div>
          <EnquirySection
            locale={locale}
            formType="inquiry"
            sourcePage={path}
            courseSlug={course.slug}
            searchParams={await searchParams}
          />
        </div>
      </section>
    </>
  );
}
