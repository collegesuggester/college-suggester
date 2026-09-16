import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";

import { UniversityDetailView } from "@/components/catalogue/university-detail";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getUniversityBySlug } from "@/lib/catalogue/universities";

/**
 * One university's page (UNI-01). Hidden and unknown universities both return a
 * real 404, so a college the client is still preparing never leaks out through
 * a guessed address.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/universities/[university]">): Promise<Metadata> {
  const { locale, university: slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const university = await getUniversityBySlug(slug, locale);
  if (!university) return {};

  const path = `/universities/${slug}`;

  return {
    title: university.seoTitle ?? `${university.name}, ${university.location}`,
    description: university.seoDescription ?? university.overviewShort,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

export default async function UniversityPage({
  params,
}: PageProps<"/[locale]/universities/[university]">) {
  const { locale, university: slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const university = await getUniversityBySlug(slug, locale);
  if (!university) {
    notFound();
  }

  return <UniversityDetailView university={university} />;
}
