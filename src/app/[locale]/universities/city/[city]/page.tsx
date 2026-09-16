import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { UniversityListPage } from "@/components/catalogue/university-list-page";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getPlaceName } from "@/lib/catalogue/universities";
import { parseFilters } from "@/lib/catalogue/university-filters";

/** Universities in one city (SRCH-06), e.g. "colleges in Bhubaneswar". */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/universities/city/[city]">): Promise<Metadata> {
  const { locale, city } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const place = await getPlaceName("city", city, locale);
  if (!place) return {};

  const t = await getTranslations({ locale, namespace: "Universities" });
  const path = `/universities/city/${city}`;

  return {
    title: t("inCity", { place }),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

export default async function UniversitiesByCityPage({
  params,
  searchParams,
}: PageProps<"/[locale]/universities/city/[city]">) {
  const { locale, city } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const place = await getPlaceName("city", city, locale);
  if (!place) {
    notFound();
  }

  const t = await getTranslations("Universities");
  const filters = parseFilters(await searchParams);

  return (
    <UniversityListPage
      locale={locale}
      filters={{ ...filters, city }}
      basePath={`/universities/city/${city}`}
      heading={t("inCity", { place })}
    />
  );
}
