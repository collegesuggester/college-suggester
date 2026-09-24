import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import type { CutoffCategory } from "./cutoffs";

/** Reading a university's cutoffs for the admin panel. */

export type AdminCutoff = {
  id: string;
  universityCourseId: string;
  courseLabel: string;
  examSlug: string;
  examName: string;
  year: number;
  category: CutoffCategory;
  openingRank: number | null;
  closingRank: number;
  sourceUrl: string;
};

export const listCutoffsForAdmin = cache(
  async (universityId: string): Promise<AdminCutoff[]> => {
    const rows = await db.admissionCutoff.findMany({
      where: { universityCourse: { universityId } },
      orderBy: [{ year: "desc" }, { category: "asc" }, { closingRank: "asc" }],
      select: {
        id: true,
        universityCourseId: true,
        year: true,
        category: true,
        openingRank: true,
        closingRank: true,
        sourceUrl: true,
        entranceExam: { select: { slug: true, name: true } },
        universityCourse: {
          select: {
            specialisation: true,
            course: {
              select: {
                translations: { select: { locale: true, name: true } },
              },
            },
          },
        },
      },
    });
    return rows.map((row) => {
      const name =
        row.universityCourse.course.translations.find((t) => t.locale === "en")
          ?.name ?? "";
      const specialisation = row.universityCourse.specialisation;
      return {
        id: row.id,
        universityCourseId: row.universityCourseId,
        courseLabel: specialisation ? `${name} — ${specialisation}` : name,
        examSlug: row.entranceExam.slug,
        examName: row.entranceExam.name,
        year: row.year,
        category: row.category,
        openingRank: row.openingRank,
        closingRank: row.closingRank,
        sourceUrl: row.sourceUrl,
      };
    });
  },
);

/** Every entrance exam, for the "Exam" choice. */
export const getExamOptions = cache(
  async (): Promise<{ value: string; label: string }[]> => {
    const rows = await db.entranceExam.findMany({
      select: { slug: true, name: true },
      orderBy: { name: "asc" },
    });
    return rows.map((row) => ({ value: row.slug, label: row.name }));
  },
);

export const countCutoffs = cache(
  async (universityId: string): Promise<number> =>
    db.admissionCutoff.count({ where: { universityCourse: { universityId } } }),
);
