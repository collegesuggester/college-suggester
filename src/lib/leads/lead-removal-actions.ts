"use server";

import { revalidatePath } from "next/cache";

import type { AuditAction } from "@/lib/audit/areas";
import { audit } from "@/lib/audit/audit";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { ERASED_NAME } from "./lead-removal";

/**
 * Archiving, erasing and deleting leads (see lead-removal.ts for the rules).
 *
 * Admin only ("leads.import": the admin data operations), checked here on
 * every call. Every irreversible action needs an explicit confirmation field,
 * so a stray request can't do it. What was done is written to the lead's
 * history with who did it, and to the activity log (codes only, never the
 * student's details or the typed reason, which can name them).
 */

export type RemovalState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "error"; message: string };

const NOT_ALLOWED: RemovalState = {
  status: "error",
  message: "You can't change leads this way.",
};
const MAX_AT_ONCE = 200;

async function admin() {
  const user = await getSignedInUser();
  return user && can(user.role, "leads.import") ? user : null;
}

function codesFrom(formData: FormData): string[] {
  return [
    ...new Set(
      formData
        .getAll("codes")
        .filter((code): code is string => typeof code === "string")
        .filter((code) => /^LD-\d{6,}$/.test(code)),
    ),
  ];
}

function reasonFrom(formData: FormData): string | null {
  const reason = String(formData.get("reason") ?? "")
    .trim()
    .slice(0, 500);
  return reason || null;
}

/** One activity entry for a bulk action: "lead LD-000123" or "5 leads". */
async function logLeads(
  action: AuditAction,
  verb: string,
  leads: { id: string; code: string }[],
) {
  if (leads.length === 0) return;
  const one = leads.length === 1 ? leads[0] : undefined;
  await audit({
    action,
    entityType: "lead",
    entityId: one?.id ?? null,
    entityLabel: one ? one.code : `${leads.length} leads`,
    summary: `${verb} ${one ? `lead ${one.code}` : `${leads.length} leads`}.`,
    changes: { leads: leads.map((lead) => lead.code) },
  });
}

function refresh(codes: string[]) {
  revalidatePath("/admin");
  for (const code of codes) revalidatePath(`/admin/leads/${code}`);
}

function checkCodes(codes: string[]): RemovalState | null {
  if (codes.length === 0) {
    return { status: "error", message: "Choose at least one lead." };
  }
  if (codes.length > MAX_AT_ONCE) {
    return {
      status: "error",
      message: `Choose at most ${MAX_AT_ONCE} leads at a time.`,
    };
  }
  return null;
}

/** Hides leads from the inbox and from partners. Nothing is lost. */
export async function archiveLeads(
  _previous: RemovalState,
  formData: FormData,
): Promise<RemovalState> {
  const user = await admin();
  if (!user) return NOT_ALLOWED;
  const codes = codesFrom(formData);
  const problem = checkCodes(codes);
  if (problem) return problem;
  const reason = reasonFrom(formData);

  const leads = await db.lead.findMany({
    where: { code: { in: codes }, archivedAt: null },
    select: { id: true, code: true },
  });
  const now = new Date();
  await db.$transaction([
    db.lead.updateMany({
      where: { id: { in: leads.map((lead) => lead.id) } },
      data: { archivedAt: now },
    }),
    db.leadActivity.createMany({
      data: leads.map((lead) => ({
        leadId: lead.id,
        actorUserId: user.id,
        type: "archived" as const,
        note: reason,
      })),
    }),
  ]);

  refresh(codes);
  await logLeads("lead.archive", "Archived", leads);
  return {
    status: "done",
    message: `${leads.length} ${leads.length === 1 ? "lead" : "leads"} archived. You can restore them from the Archived view.`,
  };
}

export async function restoreLeads(
  _previous: RemovalState,
  formData: FormData,
): Promise<RemovalState> {
  const user = await admin();
  if (!user) return NOT_ALLOWED;
  const codes = codesFrom(formData);
  const problem = checkCodes(codes);
  if (problem) return problem;

  // An erased lead has nothing left to bring back.
  const leads = await db.lead.findMany({
    where: {
      code: { in: codes },
      archivedAt: { not: null },
      anonymisedAt: null,
    },
    select: { id: true, code: true },
  });
  await db.$transaction([
    db.lead.updateMany({
      where: { id: { in: leads.map((lead) => lead.id) } },
      data: { archivedAt: null },
    }),
    db.leadActivity.createMany({
      data: leads.map((lead) => ({
        leadId: lead.id,
        actorUserId: user.id,
        type: "restored" as const,
      })),
    }),
  ]);

  refresh(codes);
  await logLeads("lead.restore", "Restored", leads);
  return {
    status: "done",
    message: `${leads.length} ${leads.length === 1 ? "lead" : "leads"} restored to the inbox.`,
  };
}

/**
 * A student's request to have their details deleted (DPDP). Removes the name,
 * number, email and everything a counsellor typed about them, for good; keeps
 * the statistics. This is the one place history notes are cleared: they hold
 * what people typed, which can identify the student.
 */
export async function eraseLead(
  _previous: RemovalState,
  formData: FormData,
): Promise<RemovalState> {
  const user = await admin();
  if (!user) return NOT_ALLOWED;
  if (formData.get("confirm") !== "yes") {
    return { status: "error", message: "Confirm that this can't be undone." };
  }
  const code = String(formData.get("code") ?? "");
  if (!/^LD-\d{6,}$/.test(code)) {
    return { status: "error", message: "That lead no longer exists." };
  }
  const reason = reasonFrom(formData);

  const lead = await db.lead.findUnique({
    where: { code },
    select: { id: true, archivedAt: true, anonymisedAt: true },
  });
  if (!lead) return { status: "error", message: "That lead no longer exists." };
  if (lead.anonymisedAt) {
    return {
      status: "error",
      message: "This student's details are already erased.",
    };
  }

  const now = new Date();
  await db.$transaction([
    db.lead.update({
      where: { id: lead.id },
      data: {
        name: ERASED_NAME,
        phone: null,
        whatsappPhone: null,
        email: null,
        lastRemark: null,
        preferredCityText: null,
        nextFollowUpAt: null,
        anonymisedAt: now,
        archivedAt: lead.archivedAt ?? now,
      },
    }),
    db.leadActivity.updateMany({
      where: {
        leadId: lead.id,
        type: { in: ["remark", "status_change", "follow_up_set"] },
      },
      data: { note: null },
    }),
    db.leadActivity.create({
      data: {
        leadId: lead.id,
        actorUserId: user.id,
        type: "erased",
        note: reason,
      },
    }),
  ]);

  refresh([code]);
  await audit({
    action: "lead.erase",
    entityType: "lead",
    entityId: lead.id,
    entityLabel: code,
    summary: `Erased the student's details on lead ${code} (DPDP request); statistics kept.`,
  });
  return {
    status: "done",
    message: "The student's details were erased. The statistics are kept.",
  };
}

/**
 * Junk that never reached a partner: removed for good with its history.
 * A lead a partner has ever held is skipped, never deleted.
 */
export async function deleteSpamLeads(
  _previous: RemovalState,
  formData: FormData,
): Promise<RemovalState> {
  const user = await admin();
  if (!user) return NOT_ALLOWED;
  if (formData.get("confirm") !== "yes") {
    return { status: "error", message: "Confirm that this can't be undone." };
  }
  const codes = codesFrom(formData);
  const problem = checkCodes(codes);
  if (problem) return problem;

  const deletable = await db.lead.findMany({
    where: {
      code: { in: codes },
      assignedPartnerId: null,
      assignments: { none: {} },
    },
    select: { id: true, code: true },
  });
  const { count } = await db.lead.deleteMany({
    where: { id: { in: deletable.map((lead) => lead.id) } },
  });

  // Nothing is left to write history to, so the activity log keeps the codes.
  if (count > 0) {
    await logLeads("lead.delete_spam", "Deleted as spam", deletable);
  }

  refresh(codes);
  const skipped = codes.length - count;
  return {
    status: "done",
    message:
      `${count} ${count === 1 ? "lead" : "leads"} deleted.` +
      (skipped > 0
        ? ` ${skipped} skipped: a partner has held ${skipped === 1 ? "it" : "them"}, or ${skipped === 1 ? "it" : "they"} no longer exist.`
        : ""),
  };
}
