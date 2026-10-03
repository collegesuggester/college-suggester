import { getTranslations } from "next-intl/server";

import { BlogCard } from "@/components/blog/blog-card";
import { PageHero } from "@/components/layout/page-hero";
import { Link } from "@/i18n/navigation";
import { getBlogCategories, listLivePosts } from "@/lib/blog/blog";
import { cn } from "@/lib/cn";

/**
 * The blog's list of articles (BLOG-01): the newest first, twelve to a page,
 * with the categories to narrow it. Used by /blog and /blog/category/….
 */
export async function BlogIndex({
  locale,
  categorySlug,
  page,
}: {
  locale: string;
  categorySlug: string | null;
  page: number;
}) {
  const [t, categories, result] = await Promise.all([
    getTranslations("Blog"),
    getBlogCategories(locale),
    listLivePosts({ locale, categorySlug, page }),
  ]);
  const current = categories.find((c) => c.slug === categorySlug) ?? null;
  const base = categorySlug ? `/blog/category/${categorySlug}` : "/blog";
  const chip = (active: boolean) =>
    cn(
      "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium",
      active
        ? "border-primary-700 bg-primary-700 text-white"
        : "border-gray-300 bg-white text-gray-700 hover:border-primary-300 hover:text-primary-700",
    );

  return (
    <>
      <PageHero
        title={current ? current.name : t("title")}
        intro={t("intro")}
      />
      <div className="container-page py-10">
        {categories.length > 0 && (
          <nav aria-label={t("categories")} className="flex flex-wrap gap-2">
            <Link href="/blog" className={chip(!categorySlug)}>
              {t("all")}
            </Link>
            {categories.map((category) => (
              <Link
                key={category.slug}
                href={`/blog/category/${category.slug}`}
                className={chip(category.slug === categorySlug)}
              >
                {category.name}
              </Link>
            ))}
          </nav>
        )}

        {result.posts.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
            {t("empty")}
          </p>
        ) : (
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {result.posts.map((post) => (
              <li key={post.slug}>
                <BlogCard post={post} locale={locale} />
              </li>
            ))}
          </ul>
        )}

        {result.pages > 1 && (
          <nav
            aria-label={t("pages")}
            className="mt-10 flex items-center justify-between text-sm"
          >
            {page > 1 ? (
              <Link
                href={page === 2 ? base : `${base}?page=${page - 1}`}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 font-medium"
              >
                {t("newer")}
              </Link>
            ) : (
              <span />
            )}
            <span className="text-gray-600">
              {t("pageOf", { page, pages: result.pages })}
            </span>
            {page < result.pages ? (
              <Link
                href={`${base}?page=${page + 1}`}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 font-medium"
              >
                {t("older")}
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </div>
    </>
  );
}

/** "?page=3" → 3; anything else → 1. */
export function readPage(value: string | string[] | undefined): number {
  const page = Number.parseInt(
    Array.isArray(value) ? (value[0] ?? "") : (value ?? ""),
    10,
  );
  return Number.isFinite(page) && page > 1 ? Math.min(page, 1000) : 1;
}
