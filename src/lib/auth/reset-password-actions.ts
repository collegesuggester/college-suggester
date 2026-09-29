"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { siteConfig } from "@/config/site";
import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/notifications/email";
import { clientIp } from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";

import { hashPassword, passwordProblem } from "./password";
import {
  isResetUsable,
  looksLikeResetToken,
  normaliseResetEmail,
  resetExpiry,
} from "./reset-token";
import { endAllSessionsFor } from "./session";
import { createSessionToken, hashSessionToken } from "./session-token";

/**
 * A partner who forgot their password asks for a link by email, then chooses a
 * new password from it (docs/02, "Forgot password").
 *
 * Nothing here tells a stranger whether an email belongs to a partner: the
 * answer to "send me a link" is the same either way, and the request is rate
 * limited. The link works once, for an hour, and a new request cancels the old
 * one. Choosing a password signs the account out everywhere.
 */

export type ForgotState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string };

export type ResetState =
  { status: "idle" } | { status: "error"; message: string };

const limiter = createRateLimiter({ limit: 5, windowMs: 15 * 60_000 });

export async function requestPasswordReset(
  _previous: ForgotState,
  formData: FormData,
): Promise<ForgotState> {
  const requestHeaders = await headers();
  if (!limiter.check(clientIp(requestHeaders)).allowed) {
    return {
      status: "error",
      message: "Too many requests. Please wait a few minutes and try again.",
    };
  }

  const email = normaliseResetEmail(formData.get("email"));
  if (!email) {
    return {
      status: "error",
      message: "Enter the email address you signed up with.",
    };
  }

  // Only an active partner can have a link. Anyone else gets the same answer.
  const user = await db.user.findFirst({
    where: { email, role: "partner", status: "active" },
    select: { id: true, name: true },
  });

  if (user) {
    const token = createSessionToken();
    await db.$transaction([
      // A new request cancels any link still waiting.
      db.passwordResetToken.deleteMany({
        where: { userId: user.id, usedAt: null },
      }),
      db.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashSessionToken(token),
          expiresAt: resetExpiry(),
        },
      }),
    ]);

    const link = `${siteConfig.url.replace(/\/$/, "")}/partner/reset-password?token=${token}`;
    await sendEmail({
      to: email,
      subject: "Choose a new College Suggester password",
      text: [
        `Hello ${user.name},`,
        "",
        "Someone (we hope you) asked to reset the password for your College Suggester partner account.",
        "Open this link to choose a new one. It works once, for one hour:",
        "",
        link,
        "",
        "If you did not ask for this, ignore this email: your password stays as it is.",
      ].join("\n"),
    });
  }

  return { status: "sent" };
}

export async function resetPassword(
  _previous: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const token = formData.get("token");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const invalid: ResetState = {
    status: "error",
    message:
      "This link doesn't work any more. Ask for a new one from the sign-in page.",
  };
  if (!looksLikeResetToken(token)) return invalid;

  const stored = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      usedAt: true,
      user: { select: { name: true, role: true, status: true } },
    },
  });
  if (
    !stored ||
    !isResetUsable(stored) ||
    stored.user.role !== "partner" ||
    stored.user.status !== "active"
  ) {
    return invalid;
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
    return { status: "error", message: "The two passwords don't match." };
  }

  await db.$transaction([
    db.user.update({
      where: { id: stored.userId },
      data: {
        passwordHash: await hashPassword(next),
        mustChangePassword: false,
      },
    }),
    db.passwordResetToken.update({
      where: { id: stored.id },
      data: { usedAt: new Date() },
    }),
  ]);

  // Out everywhere: someone who forgot their password may have lost a device.
  await endAllSessionsFor(stored.userId);
  await audit(
    {
      action: "auth.password_reset",
      entityType: "account",
      entityId: stored.userId,
      entityLabel: stored.user.name,
      summary: `${stored.user.name} reset their password from an emailed link.`,
    },
    { id: stored.userId, name: stored.user.name, role: stored.user.role },
  );

  redirect("/partner/login?reset=1");
}
