import "server-only";

import { cache } from "react";

import type { FinderCriteria } from "@/lib/catalogue/finder";
import { db } from "@/lib/db";

/**
 * What a student asked for, looked up by their own reference code.
 *
 * The finder's results page is reached with the code the student was just
 * given, so their list survives a refresh and can be reopened from the link —
 * and someone who hasn't filled the form in sees the form, not the results.
 *
 * The code alone reveals nothing personal: only the criteria are read back,
 * never the name or number.
 */
export const getFinderCriteriaByLeadCode = cache(
  async (code: string): Promise<FinderCriteria | null> => {
    if (!/^LD-\d{6,}$/.test(code)) return null;

    const lead = await db.lead.findUnique({
      where: { code },
      select: {
        percentage: true,
        budgetMax: true,
        preferredCityText: true,
        preferredCourse: { select: { slug: true } },
      },
    });
    if (!lead) return null;

    return {
      percentage: lead.percentage === null ? null : Number(lead.percentage),
      courseSlug: lead.preferredCourse?.slug ?? null,
      cityText: lead.preferredCityText,
      budgetMax: lead.budgetMax,
    };
  },
);
