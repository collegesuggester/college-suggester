import { type JWTPayload, jwtVerify, type JWTVerifyGetKey } from "jose";

import { normaliseIndianMobile } from "@/lib/contact";

/**
 * Checking the proof Firebase gives after a student types the SMS code: a
 * Firebase ID token, signed by Google (DASH-01). Pure — the signing keys are
 * passed in — so every rule is unit-tested with keys made in the test.
 *
 * The checks Firebase documents for verifying an ID token without its Admin
 * SDK: Google's RS256 signature, issued by and for this project, not expired,
 * issued in the past, a user id. On top of those, ours: it must be a phone
 * sign-in, an Indian mobile, and fresh — the code was entered in the last ten
 * minutes — because it is used once, right then, to sign the student in here.
 */

/** How long after typing the code the proof may be used. */
export const FRESH_SIGN_IN_SECONDS = 10 * 60;
/** Allowed clock difference between Google and this server. */
const CLOCK_SKEW_SECONDS = 60;

export type FirebasePhoneCheck =
  | { ok: true; phone: string; uid: string }
  | { ok: false; reason: "invalid" | "notPhone" | "notIndianMobile" | "stale" };

/** The claims of an already signature-checked token. */
export function checkFirebasePhoneClaims(
  payload: JWTPayload,
  nowSeconds: number,
): FirebasePhoneCheck {
  const { sub, iat } = payload;
  if (typeof sub !== "string" || sub.length === 0 || sub.length > 128) {
    return { ok: false, reason: "invalid" };
  }
  if (typeof iat === "number" && iat > nowSeconds + CLOCK_SKEW_SECONDS) {
    return { ok: false, reason: "invalid" };
  }

  const provider = (payload.firebase as { sign_in_provider?: unknown } | null)
    ?.sign_in_provider;
  if (provider !== "phone") return { ok: false, reason: "notPhone" };

  const authTime = payload.auth_time;
  if (
    typeof authTime !== "number" ||
    authTime > nowSeconds + CLOCK_SKEW_SECONDS
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (nowSeconds - authTime > FRESH_SIGN_IN_SECONDS) {
    return { ok: false, reason: "stale" };
  }

  const phone = normaliseIndianMobile(
    typeof payload.phone_number === "string" ? payload.phone_number : null,
  );
  if (!phone) return { ok: false, reason: "notIndianMobile" };

  return { ok: true, phone, uid: sub };
}

/** Signature, issuer, audience and expiry; then the claims above. */
export async function verifyFirebasePhoneToken(
  token: string,
  projectId: string,
  keys: JWTVerifyGetKey,
  now: Date = new Date(),
): Promise<FirebasePhoneCheck> {
  // A real token is about a kilobyte; anything far bigger isn't one.
  if (!token || token.length > 8192 || !projectId) {
    return { ok: false, reason: "invalid" };
  }
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ["RS256"],
      currentDate: now,
      clockTolerance: CLOCK_SKEW_SECONDS,
    });
    return checkFirebasePhoneClaims(payload, Math.floor(now.getTime() / 1000));
  } catch {
    return { ok: false, reason: "invalid" };
  }
}
