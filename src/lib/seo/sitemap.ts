import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

/**
 * The sitemap (NFR-02): every public page, once per language, each pointing at
 * its translations so Google shows the right language. Pure, so it is
 * unit-tested; src/app/sitemap.ts feeds it the live data.
 *
 * Only pages that exist for visitors are listed: hidden universities, empty
 * courses and unpublished pages never appear.
 */

export type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?: "daily" | "weekly" | "monthly";
  priority?: number;
  alternates: { languages: Record<string, string> };
};

export type SitemapInput = {
  baseUrl: string;
  /** Pages that always exist, e.g. "/", "/universities". */
  staticPaths: string[];
  /** Pages the client has published (About, Terms...), by slug. */
  contentSlugs: string[];
  universities: { slug: string; updatedAt: Date }[];
  states: string[];
  cities: string[];
  /** "/courses/engineering" and "/courses/engineering/btech-cse" style paths. */
  coursePaths: string[];
  landingSlugs: string[];
  /** Live blog articles and categories: "/blog/…" paths (BLOG-03). */
  blog?: { path: string; updatedAt: Date }[];
};

function entriesFor(
  baseUrl: string,
  path: string,
  extra: Pick<SitemapEntry, "lastModified" | "changeFrequency" | "priority">,
): SitemapEntry[] {
  const base = baseUrl.replace(/\/$/, "");
  const languages = Object.fromEntries(
    Object.entries(languageAlternates(path)).map(([code, href]) => [
      code,
      `${base}${href}`,
    ]),
  );
  return routing.locales.map((locale) => ({
    url: `${base}${localizedPath(locale, path)}`,
    ...extra,
    alternates: { languages },
  }));
}

export function buildSitemap(input: SitemapInput): SitemapEntry[] {
  const { baseUrl } = input;
  return [
    ...input.staticPaths.flatMap((path) =>
      entriesFor(baseUrl, path, {
        changeFrequency: "weekly",
        priority: path === "/" ? 1 : 0.8,
      }),
    ),
    ...input.contentSlugs.flatMap((slug) =>
      entriesFor(baseUrl, `/${slug}`, {
        changeFrequency: "monthly",
        priority: 0.4,
      }),
    ),
    ...input.universities.flatMap((university) =>
      entriesFor(baseUrl, `/universities/${university.slug}`, {
        lastModified: university.updatedAt,
        changeFrequency: "weekly",
        priority: 0.9,
      }),
    ),
    ...input.states.flatMap((slug) =>
      entriesFor(baseUrl, `/universities/state/${slug}`, {
        changeFrequency: "weekly",
        priority: 0.7,
      }),
    ),
    ...input.cities.flatMap((slug) =>
      entriesFor(baseUrl, `/universities/city/${slug}`, {
        changeFrequency: "weekly",
        priority: 0.7,
      }),
    ),
    ...input.coursePaths.flatMap((path) =>
      entriesFor(baseUrl, path, { changeFrequency: "weekly", priority: 0.7 }),
    ),
    ...input.landingSlugs.flatMap((slug) =>
      entriesFor(baseUrl, `/${slug}`, {
        changeFrequency: "weekly",
        priority: 0.8,
      }),
    ),
    ...(input.blog ?? []).flatMap((entry) =>
      entriesFor(baseUrl, entry.path, {
        lastModified: entry.updatedAt,
        changeFrequency: "monthly",
        priority: 0.6,
      }),
    ),
  ];
}
