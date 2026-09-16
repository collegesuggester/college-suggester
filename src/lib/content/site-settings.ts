import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import {
  type ContactDetails,
  parseAdmissionYear,
  parseContactDetails,
  parseMatchThresholds,
} from "./site-settings-schema";

/**
 * Settings the client edits in the admin panel (ADM-07: everything dynamic).
 * Each value is validated on the way out — see ./site-settings-schema.ts.
 *
 * Reads are cached per request, so the header, footer and sticky bar share one
 * query even though all three need the contact details.
 */

async function readSetting(key: string): Promise<unknown> {
  const row = await db.siteSetting.findUnique({
    where: { key },
    select: { value: true },
  });
  return row?.value;
}

/**
 * Call and WhatsApp numbers, email and address.
 *
 * Every field starts empty and stays empty until the client fills it in, so
 * the buttons that use them are simply not rendered (TRUST-04: nothing on the
 * site is invented).
 */
export const getContactDetails = cache(async (): Promise<ContactDetails> => {
  return parseContactDetails(await readSetting("contact"));
});

/** Year shown in "Admission {year}" links and pages; editable by the client. */
export const getAdmissionYear = cache(async (): Promise<number> => {
  return parseAdmissionYear(
    await readSetting("admission_year"),
    new Date().getFullYear(),
  );
});

export type { ContactDetails };

/** The percentage finder's margins, as the client has set them. */
export const getMatchThresholds = cache(async () => {
  return parseMatchThresholds(await readSetting("percentage_finder"));
});
