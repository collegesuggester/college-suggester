import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { feeRange } from "@/lib/catalogue/fee-bands";
import { db } from "@/lib/db";

import type { Attribution } from "./attribution";
import type { LeadFormValues } from "./lead-schema";

/**
 * Turning a validated form into CRM rows (LEAD-01, LEAD-05).
 *
 * One student is one lead, keyed by mobile number. A student who enquires
 * again does **not** become a second lead: the enquiry is recorded against the
 * lead they already are, the count goes up, and the history gains a line. This
 * is the client's rule — a student already with Partner A must never reappear
 * as a fresh, unassigned lead (docs/02 §4 a2).
 */

export type RecordedLead = {
  code: string;
  /** False when this student had already enquired before. */
  isNew: boolean;
  enquiryCount: number;
};

/** The wording the student agreed to, in their language, or English. */
async function currentConsentText(locale: string): Promise<string> {
  const text =
    (await db.consentText.findFirst({
      where: { purpose: "lead_form", locale, isCurrent: true },
      select: { id: true },
    })) ??
    (await db.consentText.findFirst({
      where: { purpose: "lead_form", locale: "en", isCurrent: true },
      select: { id: true },
    }));

  if (!text) {
    // Consent evidence is not optional: better to fail loudly than to store a
    // lead we can't prove the student agreed to (DPDP).
    throw new Error(
      "No current lead-form consent text. Run the database seed before accepting leads.",
    );
  }
  return text.id;
}

/**
 * What the student answered, minus the contact details.
 *
 * Name and number live on the lead itself and nowhere else, so a deletion
 * request can be honoured by clearing one row rather than hunting through
 * every enquiry's payload.
 */
function enquiryPayload(values: LeadFormValues): Prisma.InputJsonValue {
  return {
    classQualification: values.classQualification,
    courseSlug: values.courseSlug,
    courseText: values.courseText,
    cityText: values.cityText,
    stateSlug: values.stateSlug,
    percentage: values.percentage,
    budget: values.budget,
    entranceExam: values.entranceExam,
    universitySlug: values.universitySlug,
    landingSlug: values.landingSlug,
    planSlug: values.planSlug,
  };
}

export async function recordLead(
  values: LeadFormValues,
  attribution: Attribution,
): Promise<RecordedLead> {
  const consentTextId = await currentConsentText(values.locale);

  const [course, state, plan, landing] = await Promise.all([
    values.courseSlug
      ? db.course.findUnique({
          where: { slug: values.courseSlug },
          select: { id: true },
        })
      : null,
    values.stateSlug
      ? db.state.findUnique({
          where: { slug: values.stateSlug },
          select: { id: true },
        })
      : null,
    values.planSlug
      ? db.plan.findUnique({
          where: { slug: values.planSlug },
          select: { id: true },
        })
      : null,
    values.landingSlug
      ? db.landingPage.findUnique({
          where: { slug: values.landingSlug },
          select: { id: true },
        })
      : null,
  ]);

  const budget = values.budget ? feeRange(values.budget) : null;
  const now = new Date();

  return db.$transaction(async (tx) => {
    const existing = await tx.lead.findUnique({
      where: { phone: values.phone },
      select: {
        id: true,
        code: true,
        enquiryCount: true,
        email: true,
        whatsappPhone: true,
        classQualification: true,
      },
    });

    if (existing) {
      const updated = await tx.lead.update({
        where: { id: existing.id },
        data: {
          enquiryCount: { increment: 1 },
          lastEnquiredAt: now,
          // Fill in only what we didn't know before. Nothing the student told
          // us earlier — and nothing the counsellor has since edited — is
          // overwritten, and neither is the first-touch channel.
          email: existing.email ?? values.email,
          whatsappPhone: existing.whatsappPhone ?? values.whatsappPhone,
          classQualification:
            existing.classQualification ?? values.classQualification,
        },
        select: { code: true, enquiryCount: true },
      });

      await tx.leadActivity.create({
        data: {
          leadId: existing.id,
          type: "enquired_again",
          note: `Enquired again through the ${values.formType} form`,
        },
      });

      await tx.leadEnquiry.create({
        data: enquiryData(
          existing.id,
          values,
          attribution,
          plan?.id,
          landing?.id,
          now,
        ),
      });

      return {
        code: updated.code,
        isNew: false,
        enquiryCount: updated.enquiryCount,
      };
    }

    const lead = await tx.lead.create({
      data: {
        name: values.name,
        phone: values.phone,
        whatsappPhone: values.whatsappPhone,
        email: values.email,
        classQualification: values.classQualification,
        preferredCourseId: course?.id ?? null,
        preferredCourseText: values.courseText,
        preferredStateId: state?.id ?? null,
        preferredCityText: values.cityText,
        percentage: values.percentage,
        entranceExam: values.entranceExam,
        budgetMin: budget?.min ?? null,
        budgetMax: budget?.max ?? null,
        origin: "website_form",
        sourceChannel: attribution.sourceChannel,
        utmCampaign: attribution.utmCampaign,
        campaign: attribution.utmCampaign,
        firstSourcePage: values.sourcePage,
        utmSource: attribution.utmSource,
        utmMedium: attribution.utmMedium,
        utmTerm: attribution.utmTerm,
        utmContent: attribution.utmContent,
        gclid: attribution.gclid,
        fbclid: attribution.fbclid,
        referrer: attribution.referrer,
        lastEnquiredAt: now,
        locale: values.locale,
        consentTextId,
        consentAt: now,
      },
      select: { id: true, code: true },
    });

    await tx.leadEnquiry.create({
      data: enquiryData(
        lead.id,
        values,
        attribution,
        plan?.id,
        landing?.id,
        now,
      ),
    });

    return { code: lead.code, isNew: true, enquiryCount: 1 };
  });
}

function enquiryData(
  leadId: string,
  values: LeadFormValues,
  attribution: Attribution,
  planId: string | undefined,
  landingPageId: string | undefined,
  now: Date,
): Prisma.LeadEnquiryUncheckedCreateInput {
  return {
    leadId,
    formType: values.formType,
    payload: enquiryPayload(values),
    occurredAt: now,
    sourcePage: values.sourcePage,
    utmSource: attribution.utmSource,
    utmMedium: attribution.utmMedium,
    utmCampaign: attribution.utmCampaign,
    utmTerm: attribution.utmTerm,
    utmContent: attribution.utmContent,
    gclid: attribution.gclid,
    fbclid: attribution.fbclid,
    referrer: attribution.referrer,
    locale: values.locale,
    planId: planId ?? null,
    landingPageId: landingPageId ?? null,
  };
}
