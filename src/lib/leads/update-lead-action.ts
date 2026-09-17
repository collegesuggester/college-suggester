"use server";

import { revalidatePath } from "next/cache";

import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { isLeadStatus } from "./lead-status";

/**
 * A counsellor working a lead: where it has got to, what was said, and when to
 * call back (LEAD-02, PRT-11).
 *
 * Every change is also written to the lead's history, which is append-only —
 * so "who moved this to Not interested, and when" always has an answer.
 */

export type UpdateLeadState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; message: string };

/** A date input gives "2026-09-30"; anything else is ignored. */
function parseFollowUp(value: unknown): Date | null | undefined {
  if (typeof value !== "string") return undefined;
  if (value.trim() === "") return null; // cleared on purpose

  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function updateLead(
  _previous: UpdateLeadState,
  formData: FormData,
): Promise<UpdateLeadState> {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "leads.write")) {
    return { status: "error", message: "You can't change leads." };
  }

  const code = String(formData.get("code") ?? "");
  const lead = await db.lead.findUnique({
    where: { code },
    select: { id: true, status: true, nextFollowUpAt: true },
  });
  if (!lead) {
    return { status: "error", message: "That lead no longer exists." };
  }

  const nextStatus = formData.get("status");
  const remark = String(formData.get("remark") ?? "").trim();
  const followUp = parseFollowUp(formData.get("followUp"));

  if (nextStatus !== null && !isLeadStatus(nextStatus)) {
    return { status: "error", message: "That status isn't one we use." };
  }
  if (followUp === undefined && formData.get("followUp") !== null) {
    return { status: "error", message: "That follow-up date can't be read." };
  }
  if (remark.length > 2000) {
    return { status: "error", message: "That remark is too long." };
  }

  const statusChanged = isLeadStatus(nextStatus) && nextStatus !== lead.status;
  const followUpChanged =
    followUp !== undefined &&
    followUp?.getTime() !== lead.nextFollowUpAt?.getTime();

  if (!statusChanged && !followUpChanged && !remark) {
    return { status: "saved" }; // nothing to do, and nothing to complain about
  }

  await db.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id: lead.id },
      data: {
        ...(statusChanged ? { status: nextStatus } : {}),
        ...(followUpChanged ? { nextFollowUpAt: followUp } : {}),
        ...(remark ? { lastRemark: remark } : {}),
      },
    });

    if (statusChanged) {
      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          actorUserId: user.id,
          type: "status_change",
          fromStatus: lead.status,
          toStatus: nextStatus,
        },
      });
    }

    if (followUpChanged) {
      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          actorUserId: user.id,
          type: "follow_up_set",
          note: followUp
            ? `Follow up on ${followUp.toISOString().slice(0, 10)}`
            : "Follow-up date cleared",
        },
      });
    }

    if (remark) {
      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          actorUserId: user.id,
          type: "remark",
          note: remark,
        },
      });
    }
  });

  revalidatePath(`/admin/leads/${code}`);
  revalidatePath("/admin");
  return { status: "saved" };
}
