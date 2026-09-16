import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

/**
 * The consent wording to show under a lead form, in the visitor's language.
 *
 * Read from the database rather than the translation files because it is
 * evidence: the lead stores which text was agreed to, so the words on screen
 * and the words on file must be the same row (DPDP Act 2023).
 */
export const getLeadFormConsentText = cache(
  async (locale: string): Promise<string | null> => {
    const inLocale = await db.consentText.findFirst({
      where: { purpose: "lead_form", locale, isCurrent: true },
      select: { text: true },
    });
    if (inLocale) return inLocale.text;

    const inEnglish = await db.consentText.findFirst({
      where: { purpose: "lead_form", locale: "en", isCurrent: true },
      select: { text: true },
    });
    return inEnglish?.text ?? null;
  },
);
