import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/**
 * The rules for student sign-in codes (DASH-01). Pure — no database, no
 * request — so every rule is unit-tested.
 *
 * - A code is 6 digits, valid for 5 minutes, and burnt after 5 wrong tries.
 * - A new code can be asked for 30 seconds after the last one, and at most
 *   5 times an hour per number (SMS costs money; bots try to run it up).
 * - Only an HMAC of the code is stored, keyed with OTP_SECRET.
 */

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_AFTER_MS = 30_000;
export const OTP_MAX_SENDS_PER_HOUR = 5;

/** A random 6-digit code, leading zeros kept ("004271"). */
export function generateOtpCode(random: (max: number) => number = randomInt) {
  return String(random(10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
}

/** Only well-formed codes are ever compared. */
export function looksLikeOtpCode(code: string): boolean {
  return new RegExp(`^[0-9]{${OTP_LENGTH}}$`).test(code);
}

/** Tied to the number too, so one code's hash says nothing about another's. */
export function hashOtpCode(phone: string, code: string, secret: string) {
  return createHmac("sha256", secret).update(`${phone}:${code}`).digest("hex");
}

export function otpCodeMatches(
  storedHash: string,
  phone: string,
  code: string,
  secret: string,
): boolean {
  if (!looksLikeOtpCode(code)) return false;
  const expected = Buffer.from(storedHash, "hex");
  const actual = Buffer.from(hashOtpCode(phone, code, secret), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * The key for the code hashes. Required on a live server; a fixed one is
 * fine on a developer's machine and in tests, where codes are throwaway.
 */
export function otpSecret(env: {
  NODE_ENV?: string;
  OTP_SECRET?: string;
  OTP_SENDER?: string;
}): string | null {
  if (env.OTP_SECRET && env.OTP_SECRET.length >= 32) return env.OTP_SECRET;
  // A production build used for the browser tests sends codes to a log.
  const throwaway = env.NODE_ENV !== "production" || env.OTP_SENDER === "log";
  return throwaway ? "development-only-otp-secret-not-for-live-use" : null;
}

export type ChallengeState = "ok" | "expired" | "used" | "tooManyAttempts";

export function challengeState(
  challenge: { expiresAt: Date; attempts: number; consumedAt: Date | null },
  now: Date,
): ChallengeState {
  if (challenge.consumedAt) return "used";
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) return "tooManyAttempts";
  if (challenge.expiresAt.getTime() <= now.getTime()) return "expired";
  return "ok";
}

/**
 * Whether a new code may be sent now, given when the last ones went out
 * (newest first). Returns the seconds to wait, or 0.
 */
export function secondsUntilResend(
  sentAt: Date[],
  now: Date,
): { wait: number; reason: "cooldown" | "hourly" | null } {
  const latest = sentAt[0];
  if (latest) {
    const since = now.getTime() - latest.getTime();
    if (since < OTP_RESEND_AFTER_MS) {
      return {
        wait: Math.ceil((OTP_RESEND_AFTER_MS - since) / 1000),
        reason: "cooldown",
      };
    }
  }
  const hourAgo = now.getTime() - 60 * 60_000;
  const inLastHour = sentAt.filter((at) => at.getTime() > hourAgo);
  if (inLastHour.length >= OTP_MAX_SENDS_PER_HOUR) {
    const oldest = inLastHour[inLastHour.length - 1]!;
    return {
      wait: Math.ceil((oldest.getTime() + 60 * 60_000 - now.getTime()) / 1000),
      reason: "hourly",
    };
  }
  return { wait: 0, reason: null };
}
