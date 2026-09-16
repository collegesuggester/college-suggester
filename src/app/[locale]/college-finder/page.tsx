import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EnquirySection } from "@/components/leads/enquiry-section";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

const PATH = "/college-finder";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/college-finder">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Finder" });
  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, PATH),
      languages: languageAlternates(PATH),
    },
  };
}

/**
 * "Find College Based on Your Percentage" (HOME-07).
 *
 * The same enquiry form as everywhere else — the student's answers are what
 * the matching runs on, and the counsellor gets the lead either way. On
 * success they land on their own list rather than a thank-you page.
 */
export default async function CollegeFinderPage({
  params,
  searchParams,
}: PageProps<"/[locale]/college-finder">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations("Finder");

  return (
    <div className="bg-surface-alt">
      <div className="container-page grid gap-8 py-10 lg:grid-cols-2 lg:items-center lg:py-14">
        <div>
          <h1 className="text-2xl font-bold text-balance sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-3 max-w-xl text-lg text-gray-600">{t("intro")}</p>
          <p className="mt-4 max-w-xl text-sm text-gray-500">
            {t("indicative")}
          </p>
        </div>

        <EnquirySection
          locale={locale}
          formType="college_list"
          sourcePage={PATH}
          successPath="/college-finder/results"
          searchParams={await searchParams}
        />
      </div>
    </div>
  );
}
