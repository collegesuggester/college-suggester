import type { MetadataRoute } from "next";

import { siteConfig } from "@/config/site";
import { getBlogSitemapEntries } from "@/lib/blog/blog";
import { getCourseCatalogue } from "@/lib/catalogue/courses";
import { db } from "@/lib/db";
import { buildSitemap } from "@/lib/seo/sitemap";

/** Built on request, so it is always the current live catalogue. */
export const dynamic = "force-dynamic";

/** The pages that always exist (docs/03 sitemap). */
const STATIC_PATHS = [
  "/",
  "/universities",
  "/courses",
  "/college-finder",
  "/compare",
  "/plans",
  "/admission",
  "/join-as-partner",
  "/blog",
];

/** sitemap.xml (NFR-02): every live page in every language, with hreflang. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pages, universities, states, cities, catalogue, landing, blog] =
    await Promise.all([
      db.page.findMany({
        where: {
          visibility: "live",
          translations: { some: { locale: "en", NOT: { body: null } } },
        },
        select: { slug: true },
      }),
      db.university.findMany({
        where: { visibility: "live" },
        select: { slug: true, updatedAt: true },
      }),
      db.state.findMany({
        where: { universities: { some: { visibility: "live" } } },
        select: { slug: true },
      }),
      db.city.findMany({
        where: { universities: { some: { visibility: "live" } } },
        select: { slug: true },
      }),
      getCourseCatalogue("en"),
      db.landingPage.findMany({
        where: { visibility: "live", isIndexable: true },
        select: { slug: true },
      }),
      getBlogSitemapEntries(),
    ]);

  const coursePaths = catalogue.flatMap((category) => [
    `/courses/${category.slug}`,
    ...category.courses.map(
      (course) => `/courses/${category.slug}/${course.slug}`,
    ),
  ]);

  return buildSitemap({
    baseUrl: siteConfig.url,
    staticPaths: STATIC_PATHS,
    contentSlugs: pages.map((page) => page.slug),
    universities,
    states: states.map((state) => state.slug),
    cities: cities.map((city) => city.slug),
    coursePaths,
    landingSlugs: landing.map((page) => page.slug),
    blog,
  });
}
