import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { categoryLook } from "@/components/catalogue/category-look";
import { PageHero } from "@/components/layout/page-hero";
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
    <>
      <PageHero title={t("title")} intro={t("intro")} />
      <div className="container-page py-10">
        {catalogue.length === 0 && (
          <p className="mt-6 rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
            {tUniversities("emptyCatalogue")}
          </p>
        )}

        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {catalogue.map((category) => {
            const look = categoryLook(category.slug);
            const Icon = look.icon;
            return (
              <li key={category.slug}>
                <Link
                  href={`/courses/${category.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lift"
                >
                  <span
                    className={`mb-4 flex size-12 items-center justify-center rounded-xl ${look.tile}`}
                  >
                    <Icon aria-hidden="true" className="size-6" />
                  </span>
                  <h2 className="text-lg font-semibold text-ink group-hover:text-primary-700">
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
            );
          })}
        </ul>
      </div>
    </>
  );
}
