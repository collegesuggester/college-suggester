import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BlogIndex, readPage } from "@/components/blog/blog-index";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

const PATH = "/blog";

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Blog" });
  const page = readPage((await searchParams).page);
  return {
    title: page > 1 ? `${t("title")} (${page})` : t("title"),
    description: t("intro"),
    alternates: {
      canonical: localizedPath(locale, PATH),
      languages: languageAlternates(PATH),
    },
  };
}

/** The blog (BLOG-01): admission guides and news, newest first. */
export default async function BlogPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <BlogIndex
      locale={locale}
      categorySlug={null}
      page={readPage((await searchParams).page)}
    />
  );
}
