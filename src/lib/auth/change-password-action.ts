"use server";

import { headers } from "next/headers";
import type { Route } from "next";
import { redirect } from "next/navigation";

import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";

import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { homePathFor } from "./permissions";
import { endAllSessionsFor, getSignedInUser, startSession } from "./session";

/**
 * Choosing a new password — forced on first sign-in with a temporary one
 * (PRT-12), and available any time after.
 *
 * The current password is still asked for: a browser left signed in should
 * not be enough to lock the real owner out. Changing it signs the account out
 * everywhere else, which is what someone who suspects a leak needs.
 */

export type ChangePasswordState =
  { status: "idle" } | { status: "error"; message: string };

export async function changePassword(
  _previous: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await getSignedInUser();
  if (!user) redirect("/admin/login");

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const account = await db.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!(await verifyPassword(account?.passwordHash, current))) {
    return { status: "error", message: "Your current password isn't right." };
  }

  const problem = passwordProblem(next);
  if (problem === "tooShort") {
    return {
      status: "error",
      message: "Use at least 12 characters. A short sentence works well.",
    };
  }
  if (problem === "tooLong") {
    return { status: "error", message: "That password is too long." };
  }
  if (next !== confirm) {
    return { status: "error", message: "The two new passwords don't match." };
  }
  if (next === current) {
    return {
      status: "error",
      message: "Choose a password different from the one you have now.",
    };
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(next),
      mustChangePassword: false,
    },
  });

  await audit({
    action: "auth.password_change",
    entityType: "account",
    entityId: user.id,
    entityLabel: user.name,
    summary: `${user.name} changed their password and was signed out of other browsers.`,
  });

  // Out everywhere, then back in here with a fresh session.
  await endAllSessionsFor(user.id);
  const requestHeaders = await headers();
  await startSession(user.id, {
    userAgent: requestHeaders.get("user-agent"),
  });

  redirect(homePathFor(user.role) as Route);
}
