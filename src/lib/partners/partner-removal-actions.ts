"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { audit } from "@/lib/audit/audit";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { partnerDeleteBlocker } from "@/lib/leads/lead-removal";
import { notifyPartnerAssigned } from "@/lib/notifications/assignment-alert";

/**
 * When a partner is suspended or leaves: move the leads they hold, and delete
 * an account that never did anything (PRT-10, ADM-06).
 *
 * Admin only ("partners.manage"), checked on every call. Leads are never
 * moved silently: an admin chooses where they go, and every move is written to
 * each lead's history with who made it.
 */

export type PartnerRemovalState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "error"; message: string };

const NOT_ALLOWED: PartnerRemovalState = {
  status: "error",
  message: "You can't manage partners.",
};
const GONE: PartnerRemovalState = {
  status: "error",
  message: "That partner no longer exists.",
};

async function manager() {
  const user = await getSignedInUser();
  return user && can(user.role, "partners.manage") ? user : null;
}

/**
 * Gives every lead a partner holds to another active partner, or back to the
 * unassigned pool to be given out later.
 */
export async function movePartnerLeads(
  _previous: PartnerRemovalState,
  formData: FormData,
): Promise<PartnerRemovalState> {
  const user = await manager();
  if (!user) return NOT_ALLOWED;

  const code = String(formData.get("code") ?? "");
  const target = String(formData.get("target") ?? "");
  const reason = String(formData.get("reason") ?? "")
    .trim()
    .slice(0, 500);

  const profile = await db.partnerProfile.findUnique({
    where: { code },
    select: { userId: true, user: { select: { name: true } } },
  });
  if (!profile) return GONE;

  let targetPartner: { id: string; name: string } | null = null;
  if (target !== "unassigned") {
    if (target === profile.userId) {
      return {
        status: "error",
        message: "Choose a different partner to give the leads to.",
      };
    }
    targetPartner = await db.user.findFirst({
      where: { id: target, role: "partner", status: "active" },
      select: { id: true, name: true },
    });
    if (!targetPartner) {
      return {
        status: "error",
        message: "Choose an active partner, or “Unassigned”.",
      };
    }
  }

  const leads = await db.lead.findMany({
    where: { assignedPartnerId: profile.userId },
    select: { id: true, code: true },
  });
  if (leads.length === 0) {
    return { status: "error", message: "They don't hold any leads." };
  }

  const ids = leads.map((lead) => lead.id);
  const now = new Date();
  const where = targetPartner
    ? `to ${targetPartner.name}`
    : "back to unassigned";

  await db.$transaction(
    async (tx) => {
      await tx.leadAssignment.updateMany({
        where: { leadId: { in: ids }, unassignedAt: null },
        data: { unassignedAt: now },
      });
      if (targetPartner) {
        await tx.leadAssignment.createMany({
          data: ids.map((leadId) => ({
            leadId,
            partnerId: targetPartner.id,
            assignedById: user.id,
            assignedAt: now,
            reason: reason || `Moved from ${profile.user.name}`,
          })),
        });
      }
      await tx.lead.updateMany({
        where: { id: { in: ids } },
        data: {
          assignedPartnerId: targetPartner?.id ?? null,
          assignedAt: targetPartner ? now : null,
          // Shows as NEW in the new partner's sheet (PRT-14).
          partnerSeenAt: null,
        },
      });
      await tx.leadActivity.createMany({
        data: ids.map((leadId) => ({
          leadId,
          actorUserId: user.id,
          type: "reassigned" as const,
          note: `Moved from ${profile.user.name} ${where}${reason ? ` — ${reason}` : ""}`,
        })),
      });
    },
    { timeout: 2 * 60 * 1000 },
  );

  revalidatePath("/admin");
  revalidatePath("/admin/partners");
  revalidatePath(`/admin/partners/${code}`);
  await audit({
    action: "partner.move_leads",
    entityType: "partner",
    entityId: profile.userId,
    entityLabel: `${profile.user.name} (${code})`,
    summary: `Moved ${ids.length} ${ids.length === 1 ? "lead" : "leads"} from partner ${profile.user.name} ${where}.`,
    changes: {
      leads: leads.map((lead) => lead.code),
      to: targetPartner ? targetPartner.name : "unassigned",
    },
  });
  // The partner taking them over hears about it at once (NOTIF-03), the
  // same as for leads assigned one by one.
  if (targetPartner) {
    await notifyPartnerAssigned(
      targetPartner.id,
      leads.map((lead) => lead.code),
    );
  }
  return {
    status: "done",
    message: `${ids.length} ${ids.length === 1 ? "lead" : "leads"} moved ${where}.`,
  };
}

/**
 * Deletes a partner account that never did anything: no leads held, added or
 * worked, no contact taps, never signed in. Anything else is part of the
 * record, so the account is suspended instead (never lose business data).
 */
export async function deletePartner(
  _previous: PartnerRemovalState,
  formData: FormData,
): Promise<PartnerRemovalState> {
  const user = await manager();
  if (!user) return NOT_ALLOWED;
  if (formData.get("confirm") !== "yes") {
    return { status: "error", message: "Confirm that this can't be undone." };
  }

  const code = String(formData.get("code") ?? "");
  const profile = await db.partnerProfile.findUnique({
    where: { code },
    select: {
      userId: true,
      user: { select: { name: true, lastLoginAt: true } },
    },
  });
  if (!profile) return GONE;

  const [assignedLeads, addedLeads, assignmentHistory, contactTaps] =
    await Promise.all([
      db.lead.count({ where: { assignedPartnerId: profile.userId } }),
      db.lead.count({ where: { addedByUserId: profile.userId } }),
      db.leadAssignment.count({ where: { partnerId: profile.userId } }),
      db.leadContactEvent.count({ where: { partnerId: profile.userId } }),
    ]);
  const blocker = partnerDeleteBlocker({
    assignedLeads,
    addedLeads,
    assignmentHistory,
    contactTaps,
    everSignedIn: profile.user.lastLoginAt !== null,
  });
  if (blocker) return { status: "error", message: blocker };

  try {
    // The profile and sessions go with the account. The application that
    // created it stays on record.
    await db.$transaction([
      db.partnerApplication.updateMany({
        where: { userId: profile.userId },
        // An approved application must have an account, so it is closed as
        // rejected, with the reason on record.
        data: {
          userId: null,
          status: "rejected",
          rejectionReason:
            "The account was deleted by an admin before it was ever used.",
        },
      }),
      db.user.delete({ where: { id: profile.userId } }),
    ]);
  } catch {
    return {
      status: "error",
      message:
        "This account is part of the record, so it can't be deleted. Suspend it instead.",
    };
  }

  revalidatePath("/admin/partners");
  await audit({
    action: "partner.delete",
    entityType: "partner",
    entityId: profile.userId,
    entityLabel: `${profile.user.name} (${code})`,
    summary: `Deleted the unused partner account ${profile.user.name} (${code}); their application was closed as rejected.`,
  });
  redirect("/admin/partners");
}
