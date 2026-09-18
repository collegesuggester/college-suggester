"use server";

import { headers } from "next/headers";

import { db } from "@/lib/db";
import { sendPartnerApplicationAlert } from "@/lib/notifications/lead-alert";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { verifyTurnstile } from "@/lib/security/turnstile";

import {
  parsePartnerApplication,
  partnerFormObject,
  type PartnerApplicationErrors,
} from "./application-schema";

/**
 * Receiving a "Join as Partner" application (PRT-02, PRT-03).
 *
 * Nothing here creates an account or shows anything on the website. The
 * application waits for an admin to review it.
 */

export type ApplyState =
  | { status: "idle" }
  | { status: "received" }
  | { status: "invalid"; errors: PartnerApplicationErrors }
  | {
      status: "error";
      reason: "rateLimited" | "botCheck" | "alreadyApplied" | "unexpected";
    };

function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Applying is a once-in-a-while act; three a day from one address is plenty. */
const limiter = createRateLimiter({
  limit: positiveNumber(process.env.PARTNER_APPLY_RATE_LIMIT, 3),
  windowMs: 24 * 60 * 60 * 1000,
});

function clientIp(requestHeaders: Headers): string {
  return (
    requestHeaders.get("cf-connecting-ip") ??
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function applyAsPartner(
  _previous: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);

  if (!limiter.check(ip).allowed) {
    return { status: "error", reason: "rateLimited" };
  }

  const parsed = parsePartnerApplication(partnerFormObject(formData));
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
    const consent =
      (await db.consentText.findFirst({
        where: {
          purpose: "partner_application",
          locale: values.locale,
          isCurrent: true,
        },
        select: { id: true },
      })) ??
      (await db.consentText.findFirst({
        where: {
          purpose: "partner_application",
          locale: "en",
          isCurrent: true,
        },
        select: { id: true },
      }));

    if (!consent) {
      throw new Error(
        "No current partner-application consent text. Run the database seed.",
      );
    }

    // An application still being decided blocks a second one from the same
    // address (a database rule, so two tabs can't slip past it).
    const openAlready = await db.partnerApplication.findFirst({
      where: {
        email: { equals: values.email, mode: "insensitive" },
        status: { in: ["new", "on_hold"] },
      },
      select: { id: true },
    });
    if (openAlready) {
      return { status: "error", reason: "alreadyApplied" };
    }

    const state = values.stateSlug
      ? await db.state.findUnique({
          where: { slug: values.stateSlug },
          select: { id: true },
        })
      : null;

    const application = await db.partnerApplication.create({
      data: {
        name: values.name,
        phone: values.phone,
        email: values.email,
        city: values.city,
        stateId: state?.id ?? null,
        qualification: values.qualification,
        experienceYears: values.experienceYears,
        streams: values.streams,
        languages: values.languages,
        organisation: values.organisation,
        studentsPerYear: values.studentsPerYear,
        universitiesWorkedWith: values.universitiesWorkedWith,
        linkedinUrl: values.linkedinUrl,
        availability: values.availability,
        consentTextId: consent.id,
        consentAt: new Date(),
      },
      select: { id: true },
    });

    await sendPartnerApplicationAlert({
      id: application.id,
      name: values.name,
      city: values.city,
      phone: values.phone,
      email: values.email,
    });

    return { status: "received" };
  } catch (error) {
    console.error("Could not record a partner application.", error);
    return { status: "error", reason: "unexpected" };
  }
}
