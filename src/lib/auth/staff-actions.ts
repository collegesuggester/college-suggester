"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";

import { hashPassword } from "./password";
import { can } from "./permissions";
import { endAllSessionsFor, getSignedInUser } from "./session";
import { parseStaff, suspendBlocker } from "./staff-schema";

/**
 * Staff accounts (A21, NFR-03). Only a Super Admin ("users.manage"), checked
 * on every call. A new account gets a generated temporary password, shown once
 * here and never stored in the clear; the person must choose their own at
 * first sign-in. Suspending signs them out everywhere at once.
 */

export type StaffState =
  | { status: "idle" }
  | {
      status: "created";
      email: string;
      /** Shown once, here, and nowhere else. */
      temporaryPassword: string;
    }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

async function superAdmin() {
  const user = await getSignedInUser();
  return user && can(user.role, "users.manage") ? user : null;
}

const NOT_ALLOWED: StaffState = {
  status: "error",
  message: "Only a Super Admin can manage staff accounts.",
};

export async function createStaff(
  _previous: StaffState,
  formData: FormData,
): Promise<StaffState> {
  if (!(await superAdmin())) return NOT_ALLOWED;

  const fields: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") fields[key] = value;
  }
  const parsed = parseStaff(fields);
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: parsed.errors,
    };
  }
  const { name, email, role } = parsed.values;

  const existing = await db.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: { email: "That email already has an account." },
    };
  }

  const temporaryPassword = randomBytes(18).toString("base64url");
  const created = await db.user.create({
    data: {
      name,
      email,
      role,
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
    },
    select: { id: true },
  });
  await audit({
    action: "staff.create",
    entityType: "account",
    entityId: created.id,
    entityLabel: name,
    summary: `Created a ${role.replace("_", " ")} account for ${name} (${email}).`,
    changes: { role, email },
  });

  revalidatePath("/admin/users");
  return { status: "created", email, temporaryPassword };
}

export async function setStaffStatus(
  _previous: StaffState,
  formData: FormData,
): Promise<StaffState> {
  const actor = await superAdmin();
  if (!actor) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  const suspend = formData.get("suspend") === "true";

  const target = await db.user.findFirst({
    where: { id, role: { in: ["super_admin", "admin", "content_editor"] } },
    select: { id: true, name: true, role: true, status: true },
  });
  if (!target)
    return { status: "error", message: "That account no longer exists." };

  if (suspend) {
    const blocker = suspendBlocker({
      actorId: actor.id,
      targetId: target.id,
      targetRole: target.role,
    });
    if (blocker) return { status: "error", message: blocker };
  }

  await db.user.update({
    where: { id },
    data: { status: suspend ? "suspended" : "active" },
  });
  if (suspend) await endAllSessionsFor(id);
  const status = suspend ? "suspended" : "active";
  if (target.status !== status) {
    await audit({
      action: suspend ? "staff.suspend" : "staff.reactivate",
      entityType: "account",
      entityId: target.id,
      entityLabel: target.name,
      summary: suspend
        ? `Suspended ${target.name} and signed them out everywhere.`
        : `Reactivated ${target.name}.`,
      changes: { status: { from: target.status, to: status } },
    });
  }

  revalidatePath("/admin/users");
  return {
    status: "saved",
    message: suspend
      ? "Suspended. They were signed out everywhere."
      : "Reactivated. They can sign in again.",
  };
}
