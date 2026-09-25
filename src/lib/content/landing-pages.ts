import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

/**
 * Reading a campaign landing page for visitors (LP-01…03). Only a published
 * page with a headline is shown; anything else is a real 404, so an ad can
 * never land on an empty page.
 */

export type LandingPageView = {
  slug: string;
  headline: string;
  subheadline: string | null;
  bullets: string[];
  formTitle: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isIndexable: boolean;
};

/** The reasons stored in the page's JSON body, or none if it is malformed. */
export function readBullets(body: unknown): string[] {
  const list =
    body && typeof body === "object"
      ? (body as { bullets?: unknown }).bullets
      : null;
  return Array.isArray(list)
    ? list.filter((item): item is string => typeof item === "string")
    : [];
}

export const getLandingPage = cache(
  async (slug: string, locale: string): Promise<LandingPageView | null> => {
    const page = await db.landingPage.findFirst({
      where: { slug, visibility: "live" },
      select: {
        slug: true,
        isIndexable: true,
        translations: { where: { locale: { in: [locale, "en"] } } },
      },
    });
    if (!page) return null;

    const text =
      page.translations.find((row) => row.locale === locale) ??
      page.translations.find((row) => row.locale === "en");
    if (!text?.headline.trim()) return null;

    return {
      slug: page.slug,
      headline: text.headline,
      subheadline: text.subheadline,
      bullets: readBullets(text.body),
      formTitle: text.formTitle,
      seoTitle: text.seoTitle,
      seoDescription: text.seoDescription,
      isIndexable: page.isIndexable,
    };
  },
);
