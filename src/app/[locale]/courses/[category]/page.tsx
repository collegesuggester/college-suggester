import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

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
    <div className="container-page py-8">
      <nav className="text-sm">
        <Link href="/courses" className="text-primary-700 hover:underline">
          ← {t("backToCourses")}
        </Link>
      </nav>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">{category.name}</h1>
      <p className="mt-1 text-gray-600">
        {t("courseCount", { count: category.courses.length })}
      </p>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {category.courses.map((course) => (
          <li key={course.slug}>
            <Link
              href={`/courses/${category.slug}/${course.slug}`}
              className="flex h-full flex-col gap-2 rounded-lg border border-gray-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-sm"
            >
              <h2 className="text-lg font-semibold text-ink">{course.name}</h2>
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
  );
}
