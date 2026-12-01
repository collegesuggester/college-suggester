"use server";

import { hasLocale } from "next-intl";
import { headers } from "next/headers";

import { routing } from "@/i18n/routing";
import { checkFirebaseSignIn } from "@/lib/auth/firebase-token";
import { firebaseWebConfig } from "@/lib/firebase/config";
import { clientIp } from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";

import { studentSignInMode } from "./availability";
import { finishStudentSignIn } from "./finish-sign-in";

/**
 * Student sign-in through Firebase (DASH-01, LEAD-07). Google sends the SMS
 * and checks the code in the student's browser; what arrives here is
 * Firebase's signed proof of the number (an ID token). It is checked against
 * Google's public keys, then the student is signed in exactly as with our own
 * codes: same account rules, same enquiry link, same session.
 */

export type FirebaseSignInState =
  | { status: "idle" }
  | {
      status: "error";
      reason:
        | "unavailable"
        | "invalidToken"
        | "expired"
        | "invalidPhone"
        | "tooMany"
        | "notStudentNumber"
        | "suspended";
    };

function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const signInLimiter = createRateLimiter({
  limit: positiveNumber(process.env.OTP_RATE_LIMIT, 30),
  windowMs: 15 * 60_000,
});

export async function signInWithFirebase(
  _previous: FirebaseSignInState,
  formData: FormData,
): Promise<FirebaseSignInState> {
  const config = firebaseWebConfig();
  if (studentSignInMode() !== "firebase" || !config) {
    return { status: "error", reason: "unavailable" };
  }

  const ip = clientIp(await headers());
  if (!signInLimiter.check(ip).allowed) {
    return { status: "error", reason: "tooMany" };
  }

  const check = await checkFirebaseSignIn(
    String(formData.get("idToken") ?? ""),
    config.projectId,
  );
  if (!check.ok) {
    return {
      status: "error",
      reason:
        check.reason === "stale"
          ? "expired"
          : check.reason === "notIndianMobile"
            ? "invalidPhone"
            : "invalidToken",
    };
  }

  const localeInput = String(formData.get("locale") ?? "");
  const locale = hasLocale(routing.locales, localeInput)
    ? localeInput
    : routing.defaultLocale;

  return finishStudentSignIn({
    phone: check.phone,
    locale,
    next: formData.get("next"),
  });
}
