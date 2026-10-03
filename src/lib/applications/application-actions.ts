"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit/audit";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser, type SignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import {
  type ApplicationError,
  applicationHistoryNote,
  parseApplication,
} from "./rules";

/**
 * A mentor or the admin recording a student's admission applications
 * (DASH-02). Same rule as working a lead: the admin, or the partner the lead
 * is assigned to, and nobody else. Each change is a line in the lead's
 * history and an entry in the activity log.
 */

export type ApplicationState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; reason: ApplicationError | "notAllowed" | "notFound" };

type Lead = { id: string; code: string };

/** The lead, if this person may work it; otherwise null ("not found"). */
async function workableLead(
  code: string,
): Promise<{ lead: Lead; user: SignedInUser } | null> {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "leads.write")) return null;
  const lead = await db.lead.findUnique({
    where: { code },
    select: { id: true, code: true, assignedPartnerId: true },
  });
  // A partner works their own leads only (PRT-07); same answer as "not found".
  if (
    !lead ||
    (user.role === "partner" && lead.assignedPartnerId !== user.id)
  ) {
    return null;
  }
  return { lead: { id: lead.id, code: lead.code }, user };
}

function refresh(code: string) {
  revalidatePath(`/admin/leads/${code}`);
  revalidatePath("/partner");
}

/** Adds an application, or (with an id) changes one of this lead's. */
export async function saveApplication(
  _previous: ApplicationState,
  formData: FormData,
): Promise<ApplicationState> {
  const access = await workableLead(String(formData.get("leadCode") ?? ""));
  if (!access) return { status: "error", reason: "notAllowed" };
  const { lead, user } = access;

  const id = String(formData.get("id") ?? "");
  const existing = id
    ? await db.application.findFirst({
        where: { id, leadId: lead.id },
        select: { id: true, universityId: true },
      })
    : null;
  if (id && !existing) return { status: "error", reason: "notFound" };

  const parsed = parseApplication({
    // Changing an application never moves it to another university.
    universityId: existing?.universityId ?? formData.get("universityId"),
    courseText: formData.get("courseText"),
    status: formData.get("status"),
    note: formData.get("note"),
  });
  if (!parsed.ok) return { status: "error", reason: parsed.error };
  const values = parsed.values;

  const university = await db.university.findFirst({
    where: {
      id: values.universityId,
      // A new one only for a live university; an old one keeps its own.
      ...(existing ? {} : { visibility: "live" as const }),
    },
    select: { name: true },
  });
  if (!university) return { status: "error", reason: "university" };

  const note = applicationHistoryNote(
    university.name,
    values.courseText,
    values.status,
    !existing,
  );
  const saved = await db.$transaction(async (tx) => {
    const row = existing
      ? await tx.application.update({
          where: { id: existing.id },
          data: {
            courseText: values.courseText,
            status: values.status,
            note: values.note,
            updatedById: user.id,
          },
          select: { id: true },
        })
      : await tx.application.create({
          data: {
            leadId: lead.id,
            universityId: values.universityId,
            courseText: values.courseText,
            status: values.status,
            note: values.note,
            updatedById: user.id,
          },
          select: { id: true },
        });
    await tx.leadActivity.create({
      data: { leadId: lead.id, actorUserId: user.id, type: "remark", note },
    });
    return row;
  });

  await audit({
    action: existing ? "lead.application_update" : "lead.application_add",
    entityType: "lead",
    entityId: lead.id,
    entityLabel: lead.code,
    summary: `${lead.code}: ${note}.`,
    changes: { applicationId: saved.id, status: values.status },
  });
  refresh(lead.code);
  return { status: "saved" };
}

/** Removes an application recorded by mistake. */
export async function removeApplication(
  _previous: ApplicationState,
  formData: FormData,
): Promise<ApplicationState> {
  const access = await workableLead(String(formData.get("leadCode") ?? ""));
  if (!access) return { status: "error", reason: "notAllowed" };
  const { lead, user } = access;

  const application = await db.application.findFirst({
    where: { id: String(formData.get("id") ?? ""), leadId: lead.id },
    select: {
      id: true,
      courseText: true,
      university: { select: { name: true } },
    },
  });
  if (!application) return { status: "error", reason: "notFound" };

  const what = application.courseText
    ? `${application.university.name}, ${application.courseText}`
    : application.university.name;
  await db.$transaction([
    db.application.delete({ where: { id: application.id } }),
    db.leadActivity.create({
      data: {
        leadId: lead.id,
        actorUserId: user.id,
        type: "remark",
        note: `Application removed: ${what}`,
      },
    }),
  ]);
  await audit({
    action: "lead.application_remove",
    entityType: "lead",
    entityId: lead.id,
    entityLabel: lead.code,
    summary: `${lead.code}: application removed: ${what}.`,
  });
  refresh(lead.code);
  return { status: "saved" };
}
