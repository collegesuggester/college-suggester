"use server";

import { revalidatePath } from "next/cache";

import type { AuditAction } from "@/lib/audit/areas";
import { audit } from "@/lib/audit/audit";
import { generateTemporaryPassword, hashPassword } from "@/lib/auth/password";
import { can } from "@/lib/auth/permissions";
import { endAllSessionsFor, getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

/**
 * Deciding on a "Join as Partner" application (PRT-04, PRT-05, PRT-13).
 *
 * The order is the client's: documents (PAN, ID proof, signed agreement) are
 * checked offline and ticked here, and only then can the application be
 * approved. Approving creates the account and shows the temporary password
 * once, for the admin to pass on over a channel the partner already trusts.
 */

export type ReviewState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "approved"; code: string; email: string; password: string }
  | { status: "error"; message: string };

async function requireReviewer() {
  const user = await getSignedInUser();
  return user && can(user.role, "partners.manage") ? user : null;
}

export async function reviewApplication(
  _previous: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const reviewer = await requireReviewer();
  if (!reviewer) {
    return { status: "error", message: "You can't review applications." };
  }

  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  const application = await db.partnerApplication.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      documentsVerified: true,
      languages: true,
    },
  });
  if (!application) {
    return { status: "error", message: "That application no longer exists." };
  }
  if (application.status === "approved" || application.status === "rejected") {
    return {
      status: "error",
      message: "This application has already been decided.",
    };
  }

  const now = new Date();
  const reviewed = { reviewedById: reviewer.id, reviewedAt: now };
  const withNotes = notes ? { adminNotes: notes.slice(0, 2000) } : {};

  switch (decision) {
    case "verify_documents": {
      await db.partnerApplication.update({
        where: { id },
        data: {
          documentsVerified: true,
          documentsVerifiedById: reviewer.id,
          documentsVerifiedAt: now,
          ...withNotes,
        },
      });
      break;
    }

    case "hold": {
      await db.partnerApplication.update({
        where: { id },
        data: { status: "on_hold", ...reviewed, ...withNotes },
      });
      break;
    }

    case "reject": {
      if (!reason) {
        return {
          status: "error",
          message: "Please give a reason — the applicant will ask.",
        };
      }
      await db.partnerApplication.update({
        where: { id },
        data: {
          status: "rejected",
          rejectionReason: reason.slice(0, 1000),
          ...reviewed,
          ...withNotes,
        },
      });
      break;
    }

    case "approve": {
      // The client's rule: nobody gets an account before their documents
      // have been checked (PRT-13).
      if (!application.documentsVerified) {
        return {
          status: "error",
          message: 'Tick "Documents verified" before approving.',
        };
      }

      const taken = await db.user.findFirst({
        where: { email: { equals: application.email, mode: "insensitive" } },
        select: { id: true },
      });
      if (taken) {
        return {
          status: "error",
          message: `${application.email} already has an account.`,
        };
      }

      const password = generateTemporaryPassword();
      const passwordHash = await hashPassword(password);

      const profile = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            role: "partner",
            name: application.name,
            email: application.email.toLowerCase(),
            passwordHash,
            mustChangePassword: true,
          },
          select: { id: true },
        });

        const created = await tx.partnerProfile.create({
          data: {
            userId: user.id,
            applicationId: application.id,
            languages: application.languages,
          },
          select: { code: true },
        });

        await tx.partnerApplication.update({
          where: { id },
          data: {
            status: "approved",
            userId: user.id,
            ...reviewed,
            ...withNotes,
          },
        });

        return created;
      });

      revalidatePath("/admin/partners");
      await audit({
        action: "partner_application.approve",
        entityType: "partner_application",
        entityId: id,
        entityLabel: application.name,
        summary: `Approved ${application.name}'s partner application; created partner ${profile.code} with a temporary password.`,
        changes: {
          status: { from: application.status, to: "approved" },
          partnerCode: profile.code,
        },
      });
      return {
        status: "approved",
        code: profile.code,
        email: application.email.toLowerCase(),
        password,
      };
    }

    default:
      return { status: "error", message: "That isn't a decision we know." };
  }

  revalidatePath("/admin/partners");
  revalidatePath(`/admin/partners/applications/${id}`);
  const DONE: Record<string, [action: AuditAction, verb: string]> = {
    verify_documents: [
      "partner_application.verify_documents",
      "Marked the documents verified for",
    ],
    hold: [
      "partner_application.hold",
      "Put on hold the partner application of",
    ],
    reject: [
      "partner_application.reject",
      "Rejected the partner application of",
    ],
  };
  const done = DONE[decision];
  if (done) {
    await audit({
      action: done[0],
      entityType: "partner_application",
      entityId: id,
      entityLabel: application.name,
      summary: `${done[1]} ${application.name}.`,
      ...(decision === "verify_documents"
        ? {}
        : {
            changes: {
              status: {
                from: application.status,
                to: decision === "hold" ? "on_hold" : "rejected",
              },
            },
          }),
    });
  }
  return { status: "done", message: "Saved." };
}

export type SuspendState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "error"; message: string };

/**
 * Suspending locks a partner out on their next request (PRT-10). Their leads
 * stay where they are until an admin reassigns them — which the panel shows as
 * the next job — so nothing is silently moved.
 */
export async function setPartnerSuspended(
  _previous: SuspendState,
  formData: FormData,
): Promise<SuspendState> {
  const reviewer = await requireReviewer();
  if (!reviewer) {
    return { status: "error", message: "You can't manage partners." };
  }

  const code = String(formData.get("code") ?? "");
  const suspend = formData.get("suspend") === "true";
  const reason = String(formData.get("reason") ?? "").trim();

  const profile = await db.partnerProfile.findUnique({
    where: { code },
    select: { userId: true, user: { select: { name: true, status: true } } },
  });
  if (!profile) {
    return { status: "error", message: "That partner no longer exists." };
  }

  if (suspend && !reason) {
    return {
      status: "error",
      message: "Please give a reason for the suspension.",
    };
  }

  await db.$transaction([
    db.user.update({
      where: { id: profile.userId },
      data: { status: suspend ? "suspended" : "active" },
    }),
    db.partnerProfile.update({
      where: { code },
      data: suspend
        ? { suspendedAt: new Date(), suspendedReason: reason.slice(0, 1000) }
        : { suspendedAt: null, suspendedReason: null },
    }),
  ]);

  if (suspend) await endAllSessionsFor(profile.userId);
  const status = suspend ? "suspended" : "active";
  if (profile.user.status !== status) {
    await audit({
      action: suspend ? "partner.suspend" : "partner.reactivate",
      entityType: "partner",
      entityId: profile.userId,
      entityLabel: `${profile.user.name} (${code})`,
      summary: suspend
        ? `Suspended partner ${profile.user.name} (${code}) and signed them out everywhere.`
        : `Reactivated partner ${profile.user.name} (${code}).`,
      changes: { status: { from: profile.user.status, to: status } },
    });
  }

  revalidatePath("/admin/partners");
  revalidatePath(`/admin/partners/${code}`);
  return {
    status: "done",
    message: suspend
      ? "Suspended. They were signed out everywhere."
      : "Reactivated. They can sign in again.",
  };
}
