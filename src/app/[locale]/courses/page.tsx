import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getCourseCatalogue } from "@/lib/catalogue/courses";

/**
 * All course categories (CRS-01): Engineering, Management, Medical… Each
 * lists a few of its courses, so a student sees at a glance what is inside.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/courses">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Courses" });

  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, "/courses"),
      languages: languageAlternates("/courses"),
    },
  };
}

export default async function CoursesPage({
  params,
}: PageProps<"/[locale]/courses">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [t, tUniversities, catalogue] = await Promise.all([
    getTranslations("Courses"),
    getTranslations("Universities"),
    getCourseCatalogue(locale),
  ]);

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-gray-600">{t("intro")}</p>

      {catalogue.length === 0 && (
        <p className="mt-6 rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          {tUniversities("emptyCatalogue")}
        </p>
      )}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {catalogue.map((category) => (
          <li key={category.slug}>
            <Link
              href={`/courses/${category.slug}`}
              className="flex h-full flex-col rounded-lg border border-gray-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-sm"
            >
              <h2 className="text-lg font-semibold text-ink">
                {category.name}
              </h2>
              <p className="mt-0.5 text-sm text-gray-500">
                {t("courseCount", { count: category.courses.length })}
              </p>
              <p className="mt-3 text-sm text-gray-700">
                {category.courses
                  .slice(0, 4)
                  .map((course) => course.name)
                  .join(" · ")}
                {category.courses.length > 4 && " …"}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
