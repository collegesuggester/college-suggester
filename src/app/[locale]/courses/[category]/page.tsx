import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageHero } from "@/components/layout/page-hero";
import { Link } from "@/i18n/navigation";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { formatFee } from "@/lib/catalogue/format";
import { getCourseCategory } from "@/lib/catalogue/courses";

/** The courses in one field, with how many colleges offer each and from what fee. */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/courses/[category]">): Promise<Metadata> {
  const { locale, category: slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const category = await getCourseCategory(slug, locale);
  if (!category) return {};

  const t = await getTranslations({ locale, namespace: "Courses" });
  const path = `/courses/${slug}`;
  return {
    title: t("metaCategory", { category: category.name }),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

export default async function CourseCategoryPage({
  params,
}: PageProps<"/[locale]/courses/[category]">) {
  const { locale, category: slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const category = await getCourseCategory(slug, locale);
  if (!category) notFound();

  const [t, tUniversity] = await Promise.all([
    getTranslations("Courses"),
    getTranslations("UniversityPage"),
  ]);

  return (
    <>
      <PageHero
        title={category.name}
        intro={t("courseCount", { count: category.courses.length })}
        above={
          <nav>
            <Link href="/courses">← {t("backToCourses")}</Link>
          </nav>
        }
      />
      <div className="container-page py-10">
        <ul className="grid gap-5 sm:grid-cols-2">
          {category.courses.map((course) => (
            <li key={course.slug}>
              <Link
                href={`/courses/${category.slug}/${course.slug}`}
                className="flex h-full flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lift"
              >
                <h2 className="text-lg font-semibold text-ink">
                  {course.name}
                </h2>
                {course.shortDescription && (
                  <p className="text-sm text-gray-700">
                    {course.shortDescription}
                  </p>
                )}
                <p className="text-sm text-gray-600">
                  {[
                    t(`level.${course.level}`),
                    course.typicalDurationYears !== null &&
                      tUniversity("durationYears", {
                        years: course.typicalDurationYears,
                      }),
                    t("collegeCount", { count: course.stats.collegeCount }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {course.stats.feeMin !== null && (
                  <p className="text-sm font-semibold text-ink">
                    {t("feeFrom", { fee: formatFee(course.stats.feeMin) })}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
