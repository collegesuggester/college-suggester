"use server";

import { revalidatePath } from "next/cache";

import { feeRange } from "@/lib/catalogue/fee-bands";
import { audit } from "@/lib/audit/audit";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { parseManualLead } from "./manual-lead-schema";
import { notifyPartnerAssigned } from "@/lib/notifications/assignment-alert";

import { adminConsentTextId, saveLead } from "./save-lead";

/**
 * Adding one lead by hand: a phone call or a walk-in (LEAD-08b).
 *
 * Admin only, like importing: it needs the same "leads.import" permission.
 * A number already in the CRM is never made a second lead and never moved to
 * another partner (LEAD-05); the admin is told who has it.
 */

export type AddLeadState =
  | { status: "idle" }
  | { status: "added"; code: string; message: string }
  | { status: "duplicate"; code: string; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

export async function addLead(
  _previous: AddLeadState,
  formData: FormData,
): Promise<AddLeadState> {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "leads.import")) {
    return { status: "error", message: "You can't add leads." };
  }

  const input: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") input[key] = value;
  }
  const parsed = parseManualLead(input);
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: parsed.errors,
    };
  }
  const values = parsed.values;

  if (values.partnerId) {
    // Only an active partner can be given work.
    const partner = await db.user.findFirst({
      where: { id: values.partnerId, role: "partner", status: "active" },
      select: { id: true },
    });
    if (!partner) {
      return {
        status: "error",
        message: "Please fix the highlighted fields.",
        errors: { partnerId: "Choose an active partner from the list." },
      };
    }
  }

  const consentTextId = await adminConsentTextId();
  if (!consentTextId) {
    console.error("No admin_import consent text. Run the database seed.");
    return {
      status: "error",
      message: "Something went wrong at our end. Please try again later.",
    };
  }

  const saved = await db.$transaction((tx) =>
    saveLead(tx, {
      name: values.name,
      phone: values.phone,
      whatsappPhone: values.whatsappPhone,
      email: values.email,
      classQualification: values.classQualification,
      courseText: values.courseText,
      cityText: values.cityText,
      entranceExam: values.entranceExam,
      percentage: values.percentage,
      budget: values.budget ? feeRange(values.budget) : null,
      sourceChannel: values.sourceChannel,
      campaign: values.campaign,
      remarks: values.remarks,
      enquiryDate: null,
      origin: "admin_added",
      partnerId: values.partnerId,
      actorId: user.id,
      consentTextId,
    }),
  );

  revalidatePath("/admin");
  await audit({
    action: saved.kind === "duplicate" ? "lead.enquiry_add" : "lead.create",
    entityType: "lead",
    entityLabel: saved.code,
    summary:
      saved.kind === "duplicate"
        ? `Added a new enquiry to existing lead ${saved.code} (same number).`
        : `Added lead ${saved.code} by hand${values.partnerId ? " and assigned it" : ""}.`,
    changes: {
      source: values.sourceChannel,
      ...(values.partnerId ? { partnerId: values.partnerId } : {}),
    },
  });

  if (saved.kind === "duplicate") {
    return {
      status: "duplicate",
      code: saved.code,
      message: saved.partnerName
        ? `This number is already in the CRM as ${saved.code}, with ${saved.partnerName}. They keep the student; the new enquiry was added to the history.`
        : `This number is already in the CRM as ${saved.code}, not yet assigned. The new enquiry was added to the history. Use Assign on that lead to give it to a partner.`,
    };
  }
  if (values.partnerId) {
    await notifyPartnerAssigned(values.partnerId, [saved.code]);
  }
  return {
    status: "added",
    code: saved.code,
    message: `Added as ${saved.code}.`,
  };
}
