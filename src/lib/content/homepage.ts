import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

/**
 * What the homepage below the hero is built from (HOME-01…15, ADM-07).
 *
 * Every section is a row the client can show, hide and reorder; a section with
 * nothing in it (no testimonial with consent, no FAQ yet) is left out rather
 * than shown empty. Nothing is invented (TRUST-04).
 */

/** The sections in the order the client set, visible ones only. */
export const getHomepageSectionKeys = cache(async (): Promise<string[]> => {
  const rows = await db.homepageSection.findMany({
    where: { isVisible: true },
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { key: true },
  });
  return rows.map((row) => row.key);
});

export type HomepageTestimonial = {
  id: string;
  studentName: string;
  course: string | null;
  university: string | null;
  quote: string;
  rating: number | null;
};

/**
 * Real testimonials only: shown when visible AND consent is on file (TRUST-04).
 * The quote is in the visitor's language, or English while untranslated.
 */
export const getHomepageTestimonials = cache(
  async (locale: string): Promise<HomepageTestimonial[]> => {
    const rows = await db.testimonial.findMany({
      where: { visibility: "live", consentOnFile: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: 6,
      select: {
        id: true,
        studentName: true,
        course: true,
        rating: true,
        university: { select: { name: true } },
        translations: { where: { locale: { in: [locale, "en"] } } },
      },
    });

    return rows.flatMap((row) => {
      const text =
        row.translations.find((item) => item.locale === locale) ??
        row.translations.find((item) => item.locale === "en");
      return text?.quote.trim()
        ? [
            {
              id: row.id,
              studentName: row.studentName,
              course: row.course,
              university: row.university?.name ?? null,
              quote: text.quote,
              rating: row.rating,
            },
          ]
        : [];
    });
  },
);

export type HomepageFaq = { id: string; question: string; answer: string };

/** The homepage's own questions (not a university's), in the client's order. */
export const getHomepageFaqs = cache(
  async (locale: string): Promise<HomepageFaq[]> => {
    const rows = await db.faq.findMany({
      where: { isHomepage: true, visibility: "live" },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        translations: { where: { locale: { in: [locale, "en"] } } },
      },
    });

    return rows.flatMap((row) => {
      const text =
        row.translations.find((item) => item.locale === locale) ??
        row.translations.find((item) => item.locale === "en");
      return text
        ? [{ id: row.id, question: text.question, answer: text.answer }]
        : [];
    });
  },
);
