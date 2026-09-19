import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import type { DateEvent } from "./university-extras-schema";

/**
 * Reading a university's dates, scholarships and FAQs for the admin panel.
 * English text; the other languages come with auto-translate.
 */

export type AdminDate = {
  id: string;
  event: DateEvent;
  /** "2027-04-30" */
  date: string;
  isTentative: boolean;
  universityCourseId: string | null;
  courseLabel: string | null;
  notes: string;
  sourceUrl: string | null;
};

function courseLabel(course: {
  specialisation: string;
  course: { translations: { locale: string; name: string }[] };
}) {
  const name =
    course.course.translations.find((row) => row.locale === "en")?.name ?? "";
  return course.specialisation ? `${name} — ${course.specialisation}` : name;
}

const courseSelect = {
  specialisation: true,
  course: {
    select: { translations: { select: { locale: true, name: true } } },
  },
} as const;

export const listDatesForAdmin = cache(
  async (universityId: string): Promise<AdminDate[]> => {
    const rows = await db.importantDate.findMany({
      where: { universityId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        event: true,
        date: true,
        isTentative: true,
        sourceUrl: true,
        universityCourseId: true,
        universityCourse: { select: courseSelect },
        translations: { where: { locale: "en" }, select: { notes: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      event: row.event,
      date: row.date.toISOString().slice(0, 10),
      isTentative: row.isTentative,
      universityCourseId: row.universityCourseId,
      courseLabel: row.universityCourse
        ? courseLabel(row.universityCourse)
        : null,
      notes: row.translations[0]?.notes ?? "",
      sourceUrl: row.sourceUrl,
    }));
  },
);

/** This university's courses, for "Applies to" on a date. */
export const getCourseOptionsForDates = cache(
  async (universityId: string): Promise<{ value: string; label: string }[]> => {
    const rows = await db.universityCourse.findMany({
      where: { universityId, archivedAt: null },
      select: { id: true, ...courseSelect },
    });
    return rows
      .map((row) => ({ value: row.id, label: courseLabel(row) }))
      .sort((a, b) => a.label.localeCompare(b.label, "en"));
  },
);

export type AdminScholarship = {
  id: string;
  name: string;
  criteria: string;
  benefit: string;
  applicableCourses: string;
  howToApply: string;
  sourceUrl: string | null;
};

export const listScholarshipsForAdmin = cache(
  async (universityId: string): Promise<AdminScholarship[]> => {
    const rows = await db.scholarship.findMany({
      where: { universityId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        sourceUrl: true,
        translations: { where: { locale: "en" } },
      },
    });
    return rows.map((row) => {
      const text = row.translations[0];
      return {
        id: row.id,
        name: text?.name ?? "",
        criteria: text?.criteria ?? "",
        benefit: text?.benefit ?? "",
        applicableCourses: text?.applicableCourses ?? "",
        howToApply: text?.howToApply ?? "",
        sourceUrl: row.sourceUrl,
      };
    });
  },
);

export type AdminFaq = {
  id: string;
  question: string;
  answer: string;
  live: boolean;
};

export const listFaqsForAdmin = cache(
  async (universityId: string): Promise<AdminFaq[]> => {
    const rows = await db.faq.findMany({
      where: { universityId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        visibility: true,
        translations: {
          where: { locale: "en" },
          select: { question: true, answer: true },
        },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      question: row.translations[0]?.question ?? "",
      answer: row.translations[0]?.answer ?? "",
      live: row.visibility === "live",
    }));
  },
);
