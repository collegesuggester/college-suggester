import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { UniversityListPage } from "@/components/catalogue/university-list-page";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import {
  hasActiveFilters,
  parseFilters,
} from "@/lib/catalogue/university-filters";

const PATH = "/universities";

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/universities">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Universities" });
  const filters = parseFilters(await searchParams);

  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: {
      // A filtered list points back at the plain one: a hundred filter
      // combinations shouldn't compete with each other in search results.
      canonical: localizedPath(locale, PATH),
      languages: languageAlternates(PATH),
    },
    robots: hasActiveFilters(filters)
      ? { index: false, follow: true }
      : undefined,
  };
}

export default async function UniversitiesPage({
  params,
  searchParams,
}: PageProps<"/[locale]/universities">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations("Universities");

  return (
    <UniversityListPage
      locale={locale}
      filters={parseFilters(await searchParams)}
      basePath={PATH}
      heading={t("title")}
    />
  );
}
