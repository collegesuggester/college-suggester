import "server-only";

import { features } from "@/config/features";
import { otpSecret } from "@/lib/auth/otp";
import { getOtpSender } from "@/lib/auth/otp-sender";
import { firebaseWebConfig } from "@/lib/firebase/config";

/**
 * How students sign in right now, or null while they can't (the login chooser
 * then says "coming soon", so a live server never offers a sign-in that can't
 * send a code):
 *
 * - "firebase": OTP_SENDER="firebase" and the four Firebase values are set.
 *   Google sends the code from the student's browser; the server checks the
 *   proof (src/lib/auth/firebase-token.ts).
 * - "codes": our own codes, through the sender OTP_SENDER names ("log" on a
 *   developer's machine and in the browser tests), keyed with OTP_SECRET.
 */
export type StudentSignInMode = "firebase" | "codes";

export function studentSignInMode(): StudentSignInMode | null {
  if (!features.studentPortal) return null;
  if (process.env.OTP_SENDER === "firebase") {
    return firebaseWebConfig() ? "firebase" : null;
  }
  return getOtpSender() !== null && otpSecret(process.env) !== null
    ? "codes"
    : null;
}

export function studentLoginAvailable(): boolean {
  return studentSignInMode() !== null;
}
