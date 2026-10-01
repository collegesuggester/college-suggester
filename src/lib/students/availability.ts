import "server-only";

import { features } from "@/config/features";
import { otpSecret } from "@/lib/auth/otp";
import { getOtpSender } from "@/lib/auth/otp-sender";

/**
 * Whether students can sign in right now: the feature is on AND a code
 * sender and its key are configured. Until then the login chooser keeps
 * saying "coming soon", so a live server never offers a sign-in that can't
 * send a code.
 */
export function studentLoginAvailable(): boolean {
  return (
    features.studentPortal &&
    getOtpSender() !== null &&
    otpSecret(process.env) !== null
  );
}
