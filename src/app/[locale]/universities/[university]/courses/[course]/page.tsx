import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { hasLocale } from "next-intl";

import { CourseOffering } from "@/components/catalogue/course-offering";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { Link } from "@/i18n/navigation";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { universityCoursePath } from "@/lib/catalogue/course-pages";
import { getCoursePagePaths } from "@/lib/catalogue/courses";
import { formatFee } from "@/lib/catalogue/format";
import { getUniversityBySlug } from "@/lib/catalogue/universities";

/**
 * One course at one university (sitemap #6): the page behind searches like
 * "KIIT B.Tech CSE fees". Every listing of the course there — one per
 * specialisation — with its fee, eligibility and dates, then a counsellor.
 * Hidden universities and courses are a 404, like everywhere else.
 */
async function load(
  universitySlug: string,
  courseSlug: string,
  locale: string,
) {
  const university = await getUniversityBySlug(universitySlug, locale);
  if (!university) return null;
  const offerings = university.courses.filter(
    (course) => course.courseSlug === courseSlug,
  );
  if (offerings.length === 0) return null;
  return { university, offerings };
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/universities/[university]/courses/[course]">): Promise<Metadata> {
  const {
    locale,
    university: universitySlug,
    course: courseSlug,
  } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const found = await load(universitySlug, courseSlug, locale);
  if (!found) return {};

  const t = await getTranslations({ locale, namespace: "Courses" });
  const path = universityCoursePath(universitySlug, courseSlug);
  const course = found.offerings[0]!.name;
  return {
    title: t("metaUniversityCourse", {
      course,
      university: found.university.shortName ?? found.university.name,
    }),
    description:
      found.university.overviewShort ??
      t("metaUniversityCourse", { course, university: found.university.name }),
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

export default async function UniversityCoursePage({
  params,
  searchParams,
}: PageProps<"/[locale]/universities/[university]/courses/[course]">) {
  const {
    locale,
    university: universitySlug,
    course: courseSlug,
  } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const found = await load(universitySlug, courseSlug, locale);
  if (!found) notFound();
  const { university, offerings } = found;

  const [t, tUniversity, tCatalogue, format, coursePaths] = await Promise.all([
    getTranslations("Courses"),
    getTranslations("UniversityPage"),
    getTranslations("Catalogue"),
    getFormatter(),
    getCoursePagePaths(locale),
  ]);

  const courseName = offerings[0]!.name;
  const coursePage = coursePaths.get(courseSlug);
  const dates = university.importantDates.filter(
    (date) => date.courseSlug === null || date.courseSlug === courseSlug,
  );
  const otherCourses = [
    ...new Map(
      university.courses
        .filter((course) => course.courseSlug !== courseSlug)
        .map((course) => [course.courseSlug, course]),
    ).values(),
  ];
  const path = universityCoursePath(university.slug, courseSlug);

  return (
    <>
      <div className="container-page py-8">
        <nav className="text-sm">
          <Link
            href={`/universities/${university.slug}`}
            className="text-primary-700 hover:underline"
          >
            ← {university.name}
          </Link>
        </nav>

        <header className="mt-4">
          <h1 className="text-2xl font-bold sm:text-3xl">
            {t("atUniversity", {
              course: courseName,
              university: university.name,
            })}
          </h1>
          <p className="mt-1 text-gray-600">{university.location}</p>
        </header>

        <div className="mt-6 grid gap-8">
          <section aria-labelledby="details-heading">
            <h2 id="details-heading" className="sr-only">
              {t("courseDetails")}
            </h2>
            <ul className="grid gap-4">
              {offerings.map((course) => (
                <li key={course.specialisation}>
                  <CourseOffering course={course} headingLevel={2} />
                </li>
              ))}
            </ul>
            {coursePage && (
              <p className="mt-3 text-sm">
                <Link
                  href={coursePage}
                  className="text-primary-700 underline underline-offset-4"
                >
                  {t("aboutThisCourse", { course: courseName })}
                </Link>
              </p>
            )}
          </section>

          {dates.length > 0 && (
            <section
              aria-labelledby="dates-heading"
              className="border-t border-gray-200 pt-8"
            >
              <h2 id="dates-heading" className="text-xl font-bold sm:text-2xl">
                {tUniversity("importantDates")}
              </h2>
              <ul className="mt-4 grid gap-3">
                {dates.map((entry) => (
                  <li
                    key={`${entry.event}-${entry.date.toISOString()}`}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gray-100 pb-2"
                  >
                    <span className="font-medium text-ink">
                      {tCatalogue(`dateEvent.${entry.event}`)}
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
                          ({tUniversity("tentative")})
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {otherCourses.length > 0 && (
            <section
              aria-labelledby="others-heading"
              className="border-t border-gray-200 pt-8"
            >
              <h2 id="others-heading" className="text-xl font-bold sm:text-2xl">
                {t("otherCourses", { university: university.name })}
              </h2>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {otherCourses.map((course) => (
                  <li key={course.courseSlug}>
                    <Link
                      href={universityCoursePath(
                        university.slug,
                        course.courseSlug,
                      )}
                      className="flex items-baseline justify-between gap-2 rounded-md border border-gray-200 bg-white p-3 hover:border-primary-300"
                    >
                      <span className="font-medium text-ink">
                        {course.name}
                      </span>
                      <span className="text-sm text-gray-700">
                        {formatFee(course.totalFee)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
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
            <h2 className="text-xl font-bold sm:text-2xl">
              {tUniversity("needHelp")}
            </h2>
            <p className="mt-2 max-w-md text-gray-600">{t("needHelpBody")}</p>
          </div>
          <EnquirySection
            locale={locale}
            formType="inquiry"
            sourcePage={path}
            universitySlug={university.slug}
            courseSlug={courseSlug}
            searchParams={await searchParams}
          />
        </div>
      </section>
    </>
  );
}
