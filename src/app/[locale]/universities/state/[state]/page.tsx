import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { UniversityListPage } from "@/components/catalogue/university-list-page";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getPlaceName } from "@/lib/catalogue/universities";
import { parseFilters } from "@/lib/catalogue/university-filters";

/**
 * Universities in one state (SRCH-06) — a clean, linkable address for the
 * searches people actually type, like "engineering colleges in Odisha".
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/universities/state/[state]">): Promise<Metadata> {
  const { locale, state } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const place = await getPlaceName("state", state, locale);
  if (!place) return {};

  const t = await getTranslations({ locale, namespace: "Universities" });
  const path = `/universities/state/${state}`;

  return {
    title: t("inState", { place }),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

export default async function UniversitiesByStatePage({
  params,
  searchParams,
}: PageProps<"/[locale]/universities/state/[state]">) {
  const { locale, state } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const place = await getPlaceName("state", state, locale);
  if (!place) {
    notFound();
  }

  const t = await getTranslations("Universities");
  const filters = parseFilters(await searchParams);

  return (
    <UniversityListPage
      locale={locale}
      // The address decides the state; a query parameter can't contradict it.
      filters={{ ...filters, state }}
      basePath={`/universities/state/${state}`}
      heading={t("inState", { place })}
    />
  );
}
