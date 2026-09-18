import "server-only";

import { cache } from "react";

import type { ConsentPurpose } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

/**
 * The consent wording to show under a form, in the visitor's language.
 *
 * Read from the database rather than the translation files because it is
 * evidence: the record stores which text was agreed to, so the words on screen
 * and the words on file must be the same row (DPDP Act 2023).
 */
export const getConsentText = cache(
  async (purpose: ConsentPurpose, locale: string): Promise<string | null> => {
    const inLocale = await db.consentText.findFirst({
      where: { purpose, locale, isCurrent: true },
      select: { text: true },
    });
    if (inLocale) return inLocale.text;

    const inEnglish = await db.consentText.findFirst({
      where: { purpose, locale: "en", isCurrent: true },
      select: { text: true },
    });
    return inEnglish?.text ?? null;
  },
);

/** The wording under every lead form. */
export function getLeadFormConsentText(locale: string): Promise<string | null> {
  return getConsentText("lead_form", locale);
}
