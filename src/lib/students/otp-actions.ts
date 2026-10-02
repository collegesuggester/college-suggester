"use server";

import { hasLocale } from "next-intl";
import { headers } from "next/headers";
import type { Route } from "next";
import { redirect } from "next/navigation";

import { features } from "@/config/features";
import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { audit } from "@/lib/audit/audit";
import {
  challengeState,
  generateOtpCode,
  hashOtpCode,
  looksLikeOtpCode,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  otpCodeMatches,
  otpSecret,
  secondsUntilResend,
} from "@/lib/auth/otp";
import { getOtpSender } from "@/lib/auth/otp-sender";
import { removeExpiredSessions, startSession } from "@/lib/auth/session";
import { maskPhone, normaliseIndianMobile } from "@/lib/contact";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { verifyTurnstile } from "@/lib/security/turnstile";

import { signInVerifiedStudent } from "./account";
import { safeStudentNext } from "./next-path";

/**
 * Student sign-in by mobile number and SMS code (DASH-01). The only place a
 * code is used (LEAD-07): enquiry forms never ask for one.
 *
 * Step 1 sends a code (bot check, +91 mobiles only, 30 s between codes, 5 an
 * hour per number, a per-address limit). Step 2 checks it (5 tries, 5
 * minutes), then signs the student in and links their enquiry.
 */

export type OtpRequestState =
  | { status: "idle" }
  | { status: "sent"; phone: string; masked: string }
  | {
      status: "error";
      reason:
        | "unavailable"
        | "invalidPhone"
        | "botCheck"
        | "wait"
        | "tooMany"
        | "sendFailed";
      wait?: number;
    };

export type OtpVerifyState =
  | { status: "idle" }
  | {
      status: "error";
      reason:
        | "unavailable"
        | "invalidCode"
        | "wrongCode"
        | "expired"
        | "tooManyAttempts"
        | "tooMany"
        | "notStudentNumber"
        | "suspended";
      attemptsLeft?: number;
    };

function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

// Per address, on top of the per-number limits kept in the database. Tunable
// because the browser tests sign in many times from one address.
const sendLimiter = createRateLimiter({
  limit: positiveNumber(process.env.OTP_RATE_LIMIT, 10),
  windowMs: 15 * 60_000,
});
const verifyLimiter = createRateLimiter({
  limit: positiveNumber(process.env.OTP_RATE_LIMIT, 30),
  windowMs: 15 * 60_000,
});

function ready() {
  const sender = getOtpSender();
  const secret = otpSecret(process.env);
  return features.studentPortal && sender && secret ? { sender, secret } : null;
}

export async function requestStudentOtp(
  _previous: OtpRequestState,
  formData: FormData,
): Promise<OtpRequestState> {
  const setup = ready();
  if (!setup) return { status: "error", reason: "unavailable" };

  const ip = clientIp(await headers());
  if (!sendLimiter.check(ip).allowed) {
    return { status: "error", reason: "tooMany" };
  }

  const phone = normaliseIndianMobile(String(formData.get("phone") ?? ""));
  if (!phone) return { status: "error", reason: "invalidPhone" };

  const token = formData.get("cf-turnstile-response");
  const human = await verifyTurnstile(
    typeof token === "string" ? token : null,
    ip === "unknown" ? null : ip,
  );
  if (!human) return { status: "error", reason: "botCheck" };

  const now = new Date();
  const recent = await db.otpChallenge.findMany({
    where: { phone, createdAt: { gt: new Date(now.getTime() - 60 * 60_000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const pause = secondsUntilResend(
    recent.map((row) => row.createdAt),
    now,
  );
  if (pause.wait > 0) {
    return {
      status: "error",
      reason: pause.reason === "hourly" ? "tooMany" : "wait",
      wait: pause.wait,
    };
  }

  // Housekeeping: codes from yesterday are dead weight.
  await db.otpChallenge.deleteMany({
    where: { expiresAt: { lt: new Date(now.getTime() - 24 * 60 * 60_000) } },
  });

  const code = generateOtpCode();
  const challenge = await db.otpChallenge.create({
    data: {
      phone,
      codeHash: hashOtpCode(phone, code, setup.secret),
      expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      ip: ip === "unknown" ? null : ip,
    },
    select: { id: true },
  });

  try {
    await setup.sender.send(phone, code);
  } catch (error) {
    console.error("Sending a sign-in code failed.", error);
    await db.otpChallenge.delete({ where: { id: challenge.id } });
    return { status: "error", reason: "sendFailed" };
  }

  return { status: "sent", phone, masked: maskPhone(phone) ?? "" };
}

export async function verifyStudentOtp(
  _previous: OtpVerifyState,
  formData: FormData,
): Promise<OtpVerifyState> {
  const setup = ready();
  if (!setup) return { status: "error", reason: "unavailable" };

  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);
  if (!verifyLimiter.check(ip).allowed) {
    return { status: "error", reason: "tooMany" };
  }

  const phone = normaliseIndianMobile(String(formData.get("phone") ?? ""));
  const code = String(formData.get("code") ?? "").trim();
  const localeInput = String(formData.get("locale") ?? "");
  const locale = hasLocale(routing.locales, localeInput)
    ? localeInput
    : routing.defaultLocale;
  if (!phone || !looksLikeOtpCode(code)) {
    return { status: "error", reason: "invalidCode" };
  }

  const challenge = await db.otpChallenge.findFirst({
    where: { phone },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      codeHash: true,
      expiresAt: true,
      attempts: true,
      consumedAt: true,
    },
  });
  if (!challenge) return { status: "error", reason: "expired" };

  const state = challengeState(challenge, new Date());
  if (state === "tooManyAttempts") {
    return { status: "error", reason: "tooManyAttempts" };
  }
  if (state !== "ok") return { status: "error", reason: "expired" };

  // Count the try before comparing, atomically, so parallel guesses can't
  // get more than the allowed number between them.
  const counted = await db.otpChallenge.updateMany({
    where: {
      id: challenge.id,
      attempts: { lt: OTP_MAX_ATTEMPTS },
      consumedAt: null,
    },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    return { status: "error", reason: "tooManyAttempts" };
  }

  if (!otpCodeMatches(challenge.codeHash, phone, code, setup.secret)) {
    const attemptsLeft = OTP_MAX_ATTEMPTS - (challenge.attempts + 1);
    return attemptsLeft > 0
      ? { status: "error", reason: "wrongCode", attemptsLeft }
      : { status: "error", reason: "tooManyAttempts" };
  }

  // One use only: the first request to consume it wins.
  const consumed = await db.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (consumed.count === 0) return { status: "error", reason: "expired" };

  const result = await signInVerifiedStudent(phone, locale);
  if (!result.ok) return { status: "error", reason: result.reason };

  await removeExpiredSessions();
  await startSession(result.userId, {
    ip: ip === "unknown" ? null : ip,
    userAgent: requestHeaders.get("user-agent"),
  });
  // The log names the lead code, never the student's name or number.
  const label = result.leadCode ? `Student (${result.leadCode})` : "Student";
  await audit(
    {
      action: "auth.sign_in",
      entityType: "account",
      entityId: result.userId,
      entityLabel: label,
      summary: `${label} signed in with a mobile code.`,
    },
    { id: result.userId, name: label, role: "student" },
  );

  // Back to what they were doing, e.g. the plan they were buying (PAY-01).
  const next = safeStudentNext(formData.get("next")) ?? "/student";
  redirect(localizedPath(locale, next) as Route);
}
