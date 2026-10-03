import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BlogIndex, readPage } from "@/components/blog/blog-index";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getBlogCategories } from "@/lib/blog/blog";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog/category/[category]">): Promise<Metadata> {
  const { locale, category } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [t, categories] = await Promise.all([
    getTranslations({ locale, namespace: "Blog" }),
    getBlogCategories(locale),
  ]);
  const current = categories.find((c) => c.slug === category);
  if (!current) return {};
  const path = `/blog/category/${category}`;
  return {
    title: `${current.name} · ${t("title")}`,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

/** One blog category's articles. A category with no live article is a 404. */
export default async function BlogCategoryPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/category/[category]">) {
  const { locale, category } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const categories = await getBlogCategories(locale);
  if (!categories.some((c) => c.slug === category)) notFound();
  return (
    <BlogIndex
      locale={locale}
      categorySlug={category}
      page={readPage((await searchParams).page)}
    />
  );
}
