import "server-only";

import { cache } from "react";
import { db } from "@/lib/db";

import { sanitisePageBody } from "./sanitise-html";

/**
 * Pages the client writes themselves: About, Contact and the legal pages
 * (docs/04 §F). Each one is a row with a translation per language, so the
 * client can publish a page in English first and add the others later.
 *
 * A page stays hidden until the client publishes it, and the footer link
 * disappears with it — the site never shows a legal page with nothing in it,
 * and never invents terms on the client's behalf.
 */

export type ContentPage = {
  slug: string;
  title: string;
  /** Sanitised HTML, safe to render. */
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
};

/** A published page in the visitor's language, or null when there isn't one. */
export const getContentPage = cache(
  async (slug: string, locale: string): Promise<ContentPage | null> => {
    const page = await db.page.findFirst({
      where: { slug, visibility: "live" },
      select: {
        slug: true,
        translations: { where: { locale: { in: [locale, "en"] } } },
      },
    });
    if (!page) return null;

    const text =
      page.translations.find((row) => row.locale === locale) ??
      page.translations.find((row) => row.locale === "en");

    // Published but not yet written in any language: nothing to show.
    if (!text?.body?.trim()) return null;

    return {
      slug: page.slug,
      title: text.title,
      body: sanitisePageBody(text.body),
      seoTitle: text.seoTitle,
      seoDescription: text.seoDescription,
    };
  },
);
