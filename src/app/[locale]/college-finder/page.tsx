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
    <section className="relative isolate overflow-hidden text-white bg-hero">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_460px] lg:items-center lg:py-16">
        <div>
          <h1 className="text-3xl font-bold text-balance text-white sm:text-4xl">
            {t("title")}
          </h1>
          <span
            aria-hidden="true"
            className="mt-4 block h-1.5 w-20 rounded-full bg-linear-to-r from-gold-300 to-gold-500"
          />
          <p className="mt-4 max-w-xl text-lg text-primary-100">{t("intro")}</p>
          <p className="mt-4 max-w-xl text-sm text-primary-200">
            {t("indicative")}
          </p>
        </div>

        <EnquirySection
          locale={locale}
          formType="college_list"
          sourcePage={PATH}
          successPath="/college-finder/results"
          searchParams={await searchParams}
          className="border-0 border-t-4 border-t-gold-400 shadow-xl"
        />
      </div>
    </section>
  );
}
