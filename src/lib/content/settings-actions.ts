"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { parseBusinessForm } from "@/lib/payments/invoice-rules";

import {
  parseAdmissionYearForm,
  parseContactForm,
  parseStatsForm,
  parseTrackingForm,
} from "./settings-forms";

/**
 * Saving the website settings from the admin Settings page (A19, ADM-05).
 *
 * Each section is its own form and its own key in `site_settings`, the same
 * place the public pages read from, so a change is live straight away. Admin
 * only ("settings.write"), checked on every call.
 */

export type SettingsState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

const FIX = "Please fix the highlighted fields.";

async function allowed() {
  const user = await getSignedInUser();
  return user && can(user.role, "settings.write") ? user : null;
}

function fields(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

/** What each section is called in the activity log. */
const SECTION: Record<string, string> = {
  contact: "Contact details",
  admission_year: "Admission year",
  homepage_stats: "Homepage numbers",
  tracking: "Tracking IDs",
  business: "Business details for receipts",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function store(key: string, value: Prisma.InputJsonValue) {
  const before = (
    await db.siteSetting.findUnique({ where: { key }, select: { value: true } })
  )?.value;
  await db.siteSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
  // Header, footer, sticky bar and tracking read these on every page.
  revalidatePath("/", "layout");

  const changes =
    isRecord(before) && isRecord(value)
      ? changedFields(before, value)
      : changedFields({ value: before }, { value });
  if (Object.keys(changes).length > 0) {
    await audit({
      action: "settings.update",
      entityType: "setting",
      entityId: key,
      entityLabel: SECTION[key] ?? key,
      summary: `Changed ${SECTION[key] ?? key}: ${describeFields(changes)}.`,
      changes,
    });
  }
}

const NOT_ALLOWED: SettingsState = {
  status: "error",
  message: "You can't change settings.",
};

export async function saveContact(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  if (!(await allowed())) return NOT_ALLOWED;
  const parsed = parseContactForm(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };
  await store("contact", parsed.values);
  return { status: "saved", message: "Saved. The site shows it now." };
}

export async function saveAdmissionYear(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  if (!(await allowed())) return NOT_ALLOWED;
  const parsed = parseAdmissionYearForm(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };
  await store("admission_year", parsed.value);
  return {
    status: "saved",
    message: `Saved. The site says Admission ${parsed.value}.`,
  };
}

export async function saveStats(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  if (!(await allowed())) return NOT_ALLOWED;
  const parsed = parseStatsForm(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };
  await store("homepage_stats", parsed.stats);
  return {
    status: "saved",
    message: parsed.stats.some((stat) => stat.show)
      ? "Saved. The ticked numbers are on the homepage."
      : "Saved. No numbers are shown on the homepage.",
  };
}

export async function saveTracking(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  if (!(await allowed())) return NOT_ALLOWED;
  const parsed = parseTrackingForm(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };
  await store("tracking", parsed.values);
  return { status: "saved", message: "Saved. Tracking is live on the site." };
}

export async function saveBusiness(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  if (!(await allowed())) return NOT_ALLOWED;
  const parsed = parseBusinessForm(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };
  await store("business", parsed.values);
  return {
    status: "saved",
    message: parsed.values.gstin
      ? "Saved. Payments from now on get a tax invoice."
      : "Saved. Payments get a payment receipt until a GSTIN is added.",
  };
}
