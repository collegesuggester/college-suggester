import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageHero } from "@/components/layout/page-hero";
import { buttonVariants } from "@/components/ui/button";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { comparePairSlug } from "@/lib/catalogue/compare";
import { getUniversityOptions } from "@/lib/catalogue/finder";

const PATH = "/compare";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/compare">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Compare" });
  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, PATH),
      languages: languageAlternates(PATH),
    },
  };
}

const selectClasses =
  "min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

/**
 * Choosing two colleges to compare (CMP-01).
 *
 * A plain GET form, so it works without JavaScript. The two choices arrive
 * here as query parameters and are turned into the tidy shared address
 * /compare/a-vs-b, which is what people link to and Google indexes.
 */
export default async function ComparePage({
  params,
  searchParams,
}: PageProps<"/[locale]/compare">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const query = await searchParams;
  const first = typeof query.a === "string" ? query.a : "";
  const second = typeof query.b === "string" ? query.b : "";

  if (first && second) {
    const pair = comparePairSlug(first, second);
    if (pair) redirect({ href: `/compare/${pair}`, locale });
  }

  const [t, options] = await Promise.all([
    getTranslations("Compare"),
    getUniversityOptions(),
  ]);

  const bothChosen = Boolean(first && second);

  return (
    <>
      <PageHero title={t("title")} intro={t("metaDescription")} />
      <div className="container-page py-10">
        <form
          action={`${PATH}`}
          method="get"
          className="max-w-2xl rounded-2xl border border-gray-200 bg-white p-5 shadow-lg"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="block text-sm font-medium text-gray-700"
                htmlFor="a"
              >
                {t("collegeA")}
              </label>
              <select
                id="a"
                name="a"
                defaultValue={first}
                className={`${selectClasses} mt-1`}
              >
                <option value="">{t("choose")}</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="block text-sm font-medium text-gray-700"
                htmlFor="b"
              >
                {t("collegeB")}
              </label>
              <select
                id="b"
                name="b"
                defaultValue={second}
                className={`${selectClasses} mt-1`}
              >
                <option value="">{t("choose")}</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reached only when the two choices were the same college. */}
          {bothChosen && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {t("pickTwo")}
            </p>
          )}

          <button
            type="submit"
            className={buttonVariants({ className: "mt-4" })}
          >
            {t("compareNow")}
          </button>
        </form>
      </div>
    </>
  );
}
