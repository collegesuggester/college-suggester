"use server";

import { headers } from "next/headers";

import { sendEnquiryAcknowledgement } from "@/lib/notifications/enquiry-ack";
import { sendNewLeadAlert } from "@/lib/notifications/lead-alert";
import { clientIp } from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { verifyTurnstile } from "@/lib/security/turnstile";

import { readAttribution } from "./attribution";
import {
  leadFormObject,
  parseLeadForm,
  type LeadFormErrors,
} from "./lead-schema";
import { recordLead } from "./record-lead";

/**
 * Receiving an enquiry (LEAD-01).
 *
 * A Server Action can be called directly, not only through our own form, so
 * everything is checked again here: the rate limit, the bot token, and the
 * whole submission against the same schema the browser used.
 */

export type LeadFormState =
  | { status: "idle" }
  | { status: "success"; leadCode: string; isNew: boolean }
  | { status: "invalid"; errors: LeadFormErrors }
  | { status: "error"; reason: "rateLimited" | "botCheck" | "unexpected" };

/**
 * Five enquiries per ten minutes from one address by default: generous for a
 * family filling in the form for two children, useless for a script.
 *
 * Tunable because one address can mean many people — a school computer room,
 * or an office behind a single connection — and because the browser tests
 * submit far more forms than any real visitor would.
 */
function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const limiter = createRateLimiter({
  limit: positiveNumber(process.env.LEAD_RATE_LIMIT, 5),
  windowMs: positiveNumber(process.env.LEAD_RATE_WINDOW_MINUTES, 10) * 60_000,
});

export async function submitLead(
  _previous: LeadFormState,
  formData: FormData,
): Promise<LeadFormState> {
  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);

  if (!limiter.check(ip).allowed) {
    return { status: "error", reason: "rateLimited" };
  }

  const parsed = parseLeadForm(leadFormObject(formData));
  if (!parsed.ok) {
    return { status: "invalid", errors: parsed.errors };
  }

  const token = formData.get("cf-turnstile-response");
  const humanVerified = await verifyTurnstile(
    typeof token === "string" ? token : null,
    ip === "unknown" ? null : ip,
  );
  if (!humanVerified) {
    return { status: "error", reason: "botCheck" };
  }

  const values = parsed.values;

  try {
    const attribution = readAttribution({
      utmSource: formData.get("utm_source")?.toString(),
      utmMedium: formData.get("utm_medium")?.toString(),
      utmCampaign: formData.get("utm_campaign")?.toString(),
      utmTerm: formData.get("utm_term")?.toString(),
      utmContent: formData.get("utm_content")?.toString(),
      gclid: formData.get("gclid")?.toString(),
      fbclid: formData.get("fbclid")?.toString(),
      referrer:
        formData.get("referrer")?.toString() ?? requestHeaders.get("referer"),
    });

    const lead = await recordLead(values, attribution);

    // The lead is saved; an alert that fails must not undo that.
    await sendNewLeadAlert({
      code: lead.code,
      name: values.name,
      phone: values.phone,
      isNew: lead.isNew,
      enquiryCount: lead.enquiryCount,
      formType: values.formType,
      sourcePage: values.sourcePage,
      sourceChannel: attribution.sourceChannel,
    });
    await sendEnquiryAcknowledgement({
      email: values.email,
      name: values.name,
      code: lead.code,
      locale: values.locale,
      isNew: lead.isNew,
    });

    return { status: "success", leadCode: lead.code, isNew: lead.isNew };
  } catch (error) {
    // Never show a student a stack trace, and never lose the reason.
    console.error("Could not record a lead.", error);
    return { status: "error", reason: "unexpected" };
  }
}
