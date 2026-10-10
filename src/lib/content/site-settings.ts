import "server-only";

import { cache } from "react";

import { readStats, readTracking } from "./settings-forms";
import { parseCandidateCount } from "@/lib/catalogue/cutoffs";
import { db } from "@/lib/db";
import { readBusiness } from "@/lib/payments/invoice-rules";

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

/**
 * How many candidates appeared in JEE Main, for turning a percentile into a
 * rank. Null until the client enters the official figure: it is never
 * assumed, and the percentile box stays hidden without it.
 */
export const getJeeMainCandidates = cache(async (): Promise<number | null> => {
  return parseCandidateCount(await readSetting("jee_main_candidates"));
});

/** The percentage finder's margins, as the client has set them. */
export const getMatchThresholds = cache(async () => {
  return parseMatchThresholds(await readSetting("percentage_finder"));
});

/** Tracking IDs the client has entered; each is null until filled in. */
export const getTracking = cache(async () => {
  return readTracking(await readSetting("tracking"));
});

/** The homepage numbers (all rows, shown or not: the admin edits them). */
export const getHomepageStatRows = cache(async () => {
  return readStats(await readSetting("homepage_stats"));
});

/** The business named on receipts and invoices (empty until filled in). */
export const getBusinessDetails = cache(async () => {
  return readBusiness(await readSetting("business"));
});

/** The homepage numbers the client has ticked to show. */
export const getHomepageStats = cache(async () => {
  return (await getHomepageStatRows()).filter((stat) => stat.show);
});
