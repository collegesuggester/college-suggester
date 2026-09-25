import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import { toUrlValue } from "./university-filters";
import { todayInIndia } from "./university-schema";
import type { DateEventKey } from "./universities";

/**
 * The Admission page (docs/02 §5, "Admission 2026"): built from university
 * data the client already keeps, so it is never a second thing to maintain.
 * Only live universities, and only dates from today on. Nothing is invented:
 * a college with no admission status or no dates simply isn't listed.
 */

export type AdmissionDate = {
  universitySlug: string;
  universityName: string;
  event: DateEventKey;
  /** "2026-10-30" */
  date: string;
  isTentative: boolean;
  notes: string | null;
};

export const getUpcomingAdmissionDates = cache(
  async (locale: string): Promise<AdmissionDate[]> => {
    const rows = await db.importantDate.findMany({
      where: {
        date: { gte: new Date(`${todayInIndia()}T00:00:00Z`) },
        university: { visibility: "live" },
      },
      orderBy: [{ date: "asc" }, { university: { name: "asc" } }],
      take: 40,
      select: {
        event: true,
        date: true,
        isTentative: true,
        university: { select: { slug: true, name: true } },
        translations: { where: { locale: { in: [locale, "en"] } } },
      },
    });

    return rows.map((row) => {
      const note =
        row.translations.find((item) => item.locale === locale) ??
        row.translations.find((item) => item.locale === "en");
      return {
        universitySlug: row.university.slug,
        universityName: row.university.name,
        event: toUrlValue(row.event) as DateEventKey,
        date: row.date.toISOString().slice(0, 10),
        isTentative: row.isTentative,
        notes: note?.notes || null,
      };
    });
  },
);

export type AdmissionOpenCollege = {
  slug: string;
  name: string;
  status: "open" | "closing-soon" | "opening-soon";
};

/** Colleges whose admissions are open, closing soon or opening soon. */
export const getAdmissionColleges = cache(
  async (): Promise<AdmissionOpenCollege[]> => {
    const rows = await db.university.findMany({
      where: {
        visibility: "live",
        admissionStatus: { in: ["open", "closing_soon", "opening_soon"] },
      },
      orderBy: { name: "asc" },
      select: { slug: true, name: true, admissionStatus: true },
    });
    const order = { closing_soon: 0, open: 1, opening_soon: 2 } as const;
    return rows
      .flatMap((row) =>
        row.admissionStatus && row.admissionStatus !== "closed"
          ? [
              {
                slug: row.slug,
                name: row.name,
                status: toUrlValue(
                  row.admissionStatus,
                ) as AdmissionOpenCollege["status"],
                rank: order[row.admissionStatus],
              },
            ]
          : [],
      )
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "en"))
      .map(({ rank, ...college }) => {
        void rank;
        return college;
      });
  },
);
