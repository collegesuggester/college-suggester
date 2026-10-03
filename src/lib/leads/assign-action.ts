"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit/audit";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { notifyPartnerAssigned } from "@/lib/notifications/assignment-alert";

/**
 * Giving leads to a partner, one at a time or many at once (LEAD-06).
 *
 * Only a person ever moves a lead. A new enquiry or an import never takes a
 * student away from the partner who already has them (docs/02 §4 a2) — this
 * action is the only way a lead changes hands, and every move is written to
 * the history with who made it.
 */

export type AssignState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "error"; message: string };

/** A bulk selection is capped so one click can't rewrite the whole CRM. */
const MAX_AT_ONCE = 200;

export async function assignLeads(
  _previous: AssignState,
  formData: FormData,
): Promise<AssignState> {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "leads.assign")) {
    return { status: "error", message: "You can't assign leads." };
  }

  const codes = [
    ...new Set(
      formData
        .getAll("codes")
        .filter((code): code is string => typeof code === "string")
        .filter((code) => /^LD-\d{6,}$/.test(code)),
    ),
  ];
  const partnerId = String(formData.get("partnerId") ?? "");
  const reason = String(formData.get("reason") ?? "")
    .trim()
    .slice(0, 500);

  if (codes.length === 0) {
    return { status: "error", message: "Choose at least one lead." };
  }
  if (codes.length > MAX_AT_ONCE) {
    return {
      status: "error",
      message: `Assign at most ${MAX_AT_ONCE} leads at a time.`,
    };
  }

  // Only an active partner can be given work.
  const partner = await db.user.findFirst({
    where: { id: partnerId, role: "partner", status: "active" },
    select: { id: true, name: true },
  });
  if (!partner) {
    return {
      status: "error",
      message: "Choose an active partner to assign to.",
    };
  }

  const leads = await db.lead.findMany({
    where: { code: { in: codes }, archivedAt: null },
    select: { id: true, code: true, assignedPartnerId: true },
  });

  const now = new Date();
  let moved = 0;
  const movedCodes: string[] = [];

  await db.$transaction(async (tx) => {
    for (const lead of leads) {
      // Already theirs: nothing to do, and nothing to record.
      if (lead.assignedPartnerId === partner.id) continue;

      await tx.leadAssignment.updateMany({
        where: { leadId: lead.id, unassignedAt: null },
        data: { unassignedAt: now },
      });

      await tx.leadAssignment.create({
        data: {
          leadId: lead.id,
          partnerId: partner.id,
          assignedById: user.id,
          assignedAt: now,
          reason: reason || null,
        },
      });

      await tx.lead.update({
        where: { id: lead.id },
        data: {
          assignedPartnerId: partner.id,
          assignedAt: now,
          // Shows as NEW in the partner's sheet until they open it (PRT-14).
          partnerSeenAt: null,
        },
      });

      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          actorUserId: user.id,
          type: lead.assignedPartnerId ? "reassigned" : "assigned",
          note: `Assigned to ${partner.name}${reason ? ` — ${reason}` : ""}`,
        },
      });

      moved += 1;
      movedCodes.push(lead.code);
    }
  });

  if (moved > 0) {
    await audit({
      action: "lead.assign",
      entityType: "lead",
      entityId:
        moved === 1 ? leads.find((l) => l.code === movedCodes[0])!.id : null,
      entityLabel: moved === 1 ? movedCodes[0] : `${moved} leads`,
      summary: `Assigned ${moved === 1 ? `lead ${movedCodes[0]}` : `${moved} leads`} to partner ${partner.name}.`,
      changes: {
        leads: movedCodes,
        partner: partner.name,
        partnerId: partner.id,
      },
    });
  }

  revalidatePath("/admin");
  for (const code of codes) revalidatePath(`/admin/leads/${code}`);

  const skipped = codes.length - moved;
  // The partner hears about it at once (NOTIF-03).
  await notifyPartnerAssigned(partner.id, movedCodes);

  return {
    status: "done",
    message:
      moved === 0
        ? `Nothing changed — ${skipped === 1 ? "that lead is" : "those leads are"} already with ${partner.name}.`
        : `${moved} ${moved === 1 ? "lead" : "leads"} assigned to ${partner.name}.` +
          (skipped > 0 ? ` ${skipped} already with them.` : ""),
  };
}
