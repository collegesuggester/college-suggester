import "server-only";

import { cache } from "react";

import type { Prisma } from "@/generated/prisma/client";
import {
  getUniversityCardsByIds,
  type UniversityCard,
} from "@/lib/catalogue/universities";
import { sanitisePageBody } from "@/lib/content/sanitise-html";
import { db } from "@/lib/db";
import { readVariants, type StoredVariants } from "@/lib/media/image-rules";

import { POSTS_PER_PAGE, readingMinutes, summaryOf } from "./blog-rules";

/**
 * Reading the blog (BLOG-01…04). Articles are written in English for now;
 * every language falls back to English until a translation exists, like the
 * client's pages (I18N-06).
 */

function pick<T extends { locale: string }>(
  rows: T[],
  locale: string,
): T | undefined {
  return (
    rows.find((row) => row.locale === locale) ??
    rows.find((row) => row.locale === "en")
  );
}

const translationWhere = (locale: string) => ({
  where: { locale: { in: [locale, "en"] } },
});

export type BlogCategoryLink = { slug: string; name: string; posts: number };

/** Categories with at least one live article, in the admin's order. */
export const getBlogCategories = cache(
  async (locale: string): Promise<BlogCategoryLink[]> => {
    const rows = await db.blogCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      select: {
        slug: true,
        translations: translationWhere(locale),
        _count: { select: { posts: { where: { visibility: "live" } } } },
      },
    });
    return rows
      .filter((row) => row._count.posts > 0)
      .map((row) => ({
        slug: row.slug,
        name: pick(row.translations, locale)?.name ?? row.slug,
        posts: row._count.posts,
      }));
  },
);

export type BlogCard = {
  slug: string;
  title: string;
  summary: string;
  publishedAt: Date;
  minutes: number;
  category: { slug: string; name: string } | null;
  cover: StoredVariants | null;
  coverAlt: string;
};

const cardSelect = (locale: string) =>
  ({
    slug: true,
    publishedAt: true,
    translations: {
      ...translationWhere(locale),
      select: { locale: true, title: true, excerpt: true, body: true },
    },
    category: {
      select: {
        slug: true,
        translations: {
          ...translationWhere(locale),
          select: { locale: true, name: true },
        },
      },
    },
    cover: { select: { variants: true, altI18n: true } },
  }) satisfies Prisma.BlogPostSelect;

type CardRow = Prisma.BlogPostGetPayload<{
  select: ReturnType<typeof cardSelect>;
}>;

function altText(value: unknown, locale: string): string {
  if (typeof value !== "object" || value === null) return "";
  const alts = value as Record<string, unknown>;
  const text = alts[locale] ?? alts.en;
  return typeof text === "string" ? text : "";
}

function toCard(row: CardRow, locale: string): BlogCard | null {
  const text = pick(row.translations, locale);
  if (!text || !row.publishedAt) return null;
  const category = row.category
    ? {
        slug: row.category.slug,
        name:
          pick(row.category.translations, locale)?.name ?? row.category.slug,
      }
    : null;
  return {
    slug: row.slug,
    title: text.title,
    summary: summaryOf(text.excerpt, text.body),
    publishedAt: row.publishedAt,
    minutes: readingMinutes(text.body),
    category,
    cover: row.cover ? readVariants(row.cover.variants) : null,
    coverAlt: row.cover ? altText(row.cover.altI18n, locale) : "",
  };
}

/** One page of live articles, newest first, optionally in one category. */
export async function listLivePosts(input: {
  locale: string;
  categorySlug?: string | null;
  page: number;
}): Promise<{ posts: BlogCard[]; pages: number; total: number }> {
  const where: Prisma.BlogPostWhereInput = {
    visibility: "live",
    publishedAt: { lte: new Date() },
    ...(input.categorySlug ? { category: { slug: input.categorySlug } } : {}),
  };
  const [rows, total] = await Promise.all([
    db.blogPost.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      skip: (input.page - 1) * POSTS_PER_PAGE,
      take: POSTS_PER_PAGE,
      select: cardSelect(input.locale),
    }),
    db.blogPost.count({ where }),
  ]);
  return {
    posts: rows
      .map((row) => toCard(row, input.locale))
      .filter((c) => c !== null),
    pages: Math.max(1, Math.ceil(total / POSTS_PER_PAGE)),
    total,
  };
}

export type BlogArticle = BlogCard & {
  /** Cleaned again on the way out, whatever is stored. */
  bodyHtml: string;
  authorName: string;
  updatedAt: Date;
  seoTitle: string | null;
  seoDescription: string | null;
  universities: UniversityCard[];
  more: BlogCard[];
};

/** A live article by its address, with related universities and more reading. */
export const getLivePost = cache(
  async (slug: string, locale: string): Promise<BlogArticle | null> => {
    const row = await db.blogPost.findFirst({
      where: { slug, visibility: "live", publishedAt: { lte: new Date() } },
      select: {
        ...cardSelect(locale),
        id: true,
        categoryId: true,
        authorName: true,
        updatedAt: true,
        translations: {
          ...translationWhere(locale),
          select: {
            locale: true,
            title: true,
            excerpt: true,
            body: true,
            seoTitle: true,
            seoDescription: true,
          },
        },
        universities: {
          orderBy: { sortOrder: "asc" },
          select: { universityId: true },
        },
      },
    });
    if (!row) return null;
    const card = toCard(row, locale);
    const text = pick(row.translations, locale);
    if (!card || !text) return null;

    const [universities, moreRows] = await Promise.all([
      getUniversityCardsByIds(
        row.universities.map((u) => u.universityId),
        locale,
      ),
      db.blogPost.findMany({
        where: {
          visibility: "live",
          publishedAt: { lte: new Date() },
          id: { not: row.id },
          ...(row.categoryId ? { categoryId: row.categoryId } : {}),
        },
        orderBy: { publishedAt: "desc" },
        take: 3,
        select: cardSelect(locale),
      }),
    ]);
    return {
      ...card,
      bodyHtml: sanitisePageBody(text.body),
      authorName: row.authorName,
      updatedAt: row.updatedAt,
      seoTitle: text.seoTitle,
      seoDescription: text.seoDescription,
      universities,
      more: moreRows.map((r) => toCard(r, locale)).filter((c) => c !== null),
    };
  },
);

/** Live article and category addresses, for the sitemap. */
export async function getBlogSitemapEntries(): Promise<
  { path: string; updatedAt: Date }[]
> {
  const [posts, categories] = await Promise.all([
    db.blogPost.findMany({
      where: { visibility: "live", publishedAt: { lte: new Date() } },
      select: { slug: true, updatedAt: true },
    }),
    db.blogCategory.findMany({
      where: { posts: { some: { visibility: "live" } } },
      select: { slug: true, updatedAt: true },
    }),
  ]);
  return [
    ...posts.map((p) => ({ path: `/blog/${p.slug}`, updatedAt: p.updatedAt })),
    ...categories.map((c) => ({
      path: `/blog/category/${c.slug}`,
      updatedAt: c.updatedAt,
    })),
  ];
}
