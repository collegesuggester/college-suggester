import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";
import { getMatchThresholds } from "@/lib/content/site-settings";

import { formatLocation, localizedName } from "./format";
import { bestMatch, type MatchLabel, matchCourse } from "./match";
import { toUrlValue, type UniversityTypeFilter } from "./university-filters";

/**
 * The percentage finder's results (HOME-07, R4).
 *
 * Only colleges with a course the student could realistically get into are
 * returned, and each one says how well it fits. A course the client hasn't
 * given a cut-off for is never matched — see ./match.ts for why.
 */

export type FinderCriteria = {
  percentage: number | null;
  courseSlug: string | null;
  cityText: string | null;
  /** Top of the budget band the student chose, in rupees. */
  budgetMax: number | null;
};

export type FinderMatch = {
  slug: string;
  name: string;
  location: string;
  type: UniversityTypeFilter;
  label: MatchLabel;
  /** The matching courses, best first. */
  courses: {
    name: string;
    totalFee: number;
    minPercent: number | null;
    label: MatchLabel;
  }[];
};

export const findMatchingColleges = cache(
  async (criteria: FinderCriteria, locale: string): Promise<FinderMatch[]> => {
    const thresholds = await getMatchThresholds();

    const universities = await db.university.findMany({
      where: {
        visibility: "live",
        courses: {
          some: {
            visibility: "live",
            // Without a cut-off there is nothing to match against.
            minPercentGeneral: { not: null },
            ...(criteria.courseSlug
              ? { course: { slug: criteria.courseSlug } }
              : {}),
          },
        },
      },
      select: {
        slug: true,
        name: true,
        type: true,
        nirfRank: true,
        city: { select: { nameI18n: true } },
        state: { select: { nameI18n: true } },
        courses: {
          where: {
            visibility: "live",
            minPercentGeneral: { not: null },
            ...(criteria.courseSlug
              ? { course: { slug: criteria.courseSlug } }
              : {}),
          },
          select: {
            totalFee: true,
            minPercentGeneral: true,
            course: {
              select: {
                translations: { select: { locale: true, name: true } },
              },
            },
          },
        },
      },
      take: 200,
    });

    const matches: FinderMatch[] = [];

    for (const university of universities) {
      const courses = university.courses
        .map((row) => {
          const minPercent =
            row.minPercentGeneral === null
              ? null
              : Number(row.minPercentGeneral);
          const label = matchCourse(
            {
              studentPercent: criteria.percentage,
              minPercent,
              totalFee: row.totalFee,
              budgetMax: criteria.budgetMax,
            },
            thresholds,
          );
          if (!label) return null;

          const translations = row.course.translations;
          const name =
            translations.find((t) => t.locale === locale)?.name ??
            translations.find((t) => t.locale === "en")?.name ??
            "";

          return { name, totalFee: row.totalFee, minPercent, label };
        })
        .filter((course) => course !== null);

      const label = bestMatch(courses.map((course) => course.label));
      if (!label) continue;

      const city = localizedName(university.city.nameI18n, locale);
      const state = localizedName(university.state.nameI18n, locale);

      matches.push({
        slug: university.slug,
        name: university.name,
        location: formatLocation(city, state),
        type: toUrlValue(university.type) as UniversityTypeFilter,
        label,
        courses: courses.sort((a, b) =>
          a.label === b.label
            ? a.totalFee - b.totalFee
            : a.label === "good"
              ? -1
              : 1,
        ),
      });
    }

    // Good matches first, then by name — never by anything we'd have to invent.
    return matches.sort((a, b) =>
      a.label === b.label
        ? a.name.localeCompare(b.name, "en")
        : a.label === "good"
          ? -1
          : 1,
    );
  },
);

/** Live colleges, for the compare pickers. */
export const getUniversityOptions = cache(
  async (): Promise<{ value: string; label: string }[]> => {
    const rows = await db.university.findMany({
      where: { visibility: "live" },
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
    });
    return rows.map((row) => ({ value: row.slug, label: row.name }));
  },
);
