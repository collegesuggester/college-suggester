"use server";

import { headers } from "next/headers";
import type { Route } from "next";
import { redirect } from "next/navigation";

import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";

import { verifyPassword } from "./password";
import { homePathFor } from "./permissions";
import {
  endSession,
  getSignedInUser,
  removeExpiredSessions,
  startSession,
} from "./session";

/**
 * Signing in (PRT-05, PRT-12).
 *
 * The answer is deliberately the same whether the email is unknown, the
 * password is wrong, or the account has no password: anything more precise
 * tells an attacker which of our emails are real.
 *
 * A suspended account is told plainly, because that person needs to contact
 * the office rather than keep guessing their password.
 */

export type SignInState =
  | { status: "idle" }
  | { status: "error"; reason: "invalid" | "suspended" | "rateLimited" };

/**
 * Ten attempts per fifteen minutes from one address by default: generous for a
 * tired counsellor, useless for guessing passwords.
 *
 * Tunable because the whole office can share one address, and because the
 * browser tests sign in far more often than any real day of work.
 */
function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const limiter = createRateLimiter({
  limit: positiveNumber(process.env.SIGN_IN_RATE_LIMIT, 10),
  windowMs:
    positiveNumber(process.env.SIGN_IN_RATE_WINDOW_MINUTES, 15) * 60_000,
});

export async function signIn(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);

  if (!limiter.check(ip).allowed) {
    return { status: "error", reason: "rateLimited" };
  }

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { status: "error", reason: "invalid" };
  }

  const user = await db.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: {
      id: true,
      name: true,
      role: true,
      status: true,
      passwordHash: true,
      mustChangePassword: true,
    },
  });

  const passwordMatches = await verifyPassword(user?.passwordHash, password);
  if (!user || !passwordMatches) {
    // Only for a real account: logging every guessed email would fill the
    // log with strangers' addresses.
    if (user) {
      await audit(
        {
          action: "auth.sign_in_failed",
          entityType: "account",
          entityId: user.id,
          entityLabel: user.name,
          summary: `Failed sign-in for ${user.name}: wrong password.`,
        },
        { id: user.id, name: user.name, role: user.role },
      );
    }
    return { status: "error", reason: "invalid" };
  }

  if (user.status !== "active") {
    await audit(
      {
        action: "auth.sign_in_blocked",
        entityType: "account",
        entityId: user.id,
        entityLabel: user.name,
        summary: `${user.name} tried to sign in, but the account is suspended.`,
      },
      { id: user.id, name: user.name, role: user.role },
    );
    return { status: "error", reason: "suspended" };
  }

  await removeExpiredSessions();
  await startSession(user.id, {
    ip: ip === "unknown" ? null : ip,
    userAgent: requestHeaders.get("user-agent"),
  });
  await db.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  await audit(
    {
      action: "auth.sign_in",
      entityType: "account",
      entityId: user.id,
      entityLabel: user.name,
      summary: `${user.name} signed in.`,
    },
    { id: user.id, name: user.name, role: user.role },
  );

  // redirect() works by throwing, so it must be the last thing here. The cast
  // is because the partner and student panels are later steps; the one list of
  // landing paths lives in ./permissions.ts.
  redirect(homePathFor(user.role) as Route);
}

/** Back to the sign-in page the person came from: partners and staff differ. */
export async function signOut(): Promise<void> {
  const user = await getSignedInUser();
  if (user) {
    await audit({
      action: "auth.sign_out",
      entityType: "account",
      entityId: user.id,
      entityLabel: user.name,
      summary: `${user.name} signed out.`,
    });
  }
  await endSession();
  redirect(
    user?.role === "partner"
      ? "/partner/login"
      : user?.role === "student"
        ? "/login/student"
        : "/admin/login",
  );
}
