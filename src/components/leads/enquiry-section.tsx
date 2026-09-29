import { getAllCourseOptions } from "@/lib/catalogue/universities";
import { getLeadFormConsentText } from "@/lib/leads/consent";
import { getNonce } from "@/lib/security/nonce";
import type { LeadFormType } from "@/lib/leads/lead-schema";

import { InquiryForm } from "./inquiry-form";

/**
 * Everything the lead form needs, fetched once on the server: the consent
 * wording being agreed to, the course list, and the marketing parameters from
 * the current address so they travel with the enquiry (TRK-03).
 *
 * Pages just place this; they don't need to know how a lead is captured.
 */

const ATTRIBUTION_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
] as const;

function attributionFields(
  searchParams: Record<string, string | string[] | undefined> | undefined,
): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const key of ATTRIBUTION_KEYS) {
    const value = searchParams?.[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) fields[key] = first;
  }
  return fields;
}

export async function EnquirySection({
  locale,
  formType,
  sourcePage,
  searchParams,
  universitySlug,
  landingSlug,
  planSlug,
  courseSlug,
  successPath,
  className,
}: {
  locale: string;
  formType: LeadFormType;
  sourcePage: string;
  searchParams?: Record<string, string | string[] | undefined>;
  universitySlug?: string;
  landingSlug?: string;
  planSlug?: string;
  /** Pre-selects the course, on a course page. */
  courseSlug?: string;
  successPath?: string;
  className?: string;
}) {
  const [consentText, courses] = await Promise.all([
    getLeadFormConsentText(locale),
    getAllCourseOptions(locale),
  ]);

  // No consent wording means the seed hasn't run. Collecting personal details
  // without recording what was agreed to would be worse than showing no form.
  if (!consentText) {
    console.error(
      "No lead-form consent text found — the enquiry form was not rendered.",
    );
    return null;
  }

  return (
    <InquiryForm
      formType={formType}
      locale={locale}
      consentText={consentText}
      courses={courses}
      sourcePage={sourcePage}
      universitySlug={universitySlug}
      landingSlug={landingSlug}
      planSlug={planSlug}
      courseSlug={courseSlug}
      successPath={successPath}
      attribution={attributionFields(searchParams)}
      turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null}
      nonce={await getNonce()}
      className={className}
    />
  );
}
