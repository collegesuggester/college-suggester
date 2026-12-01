import "server-only";

import { createRemoteJWKSet, type JWTVerifyGetKey } from "jose";

import {
  type FirebasePhoneCheck,
  verifyFirebasePhoneToken,
} from "./firebase-claims";

/**
 * Google's public keys for Firebase ID tokens. Fetched when first needed and
 * cached (they rotate every few hours; jose refetches when a token names a key
 * it doesn't have). Public keys: no Firebase secret or service account is
 * kept on this server.
 */
const GOOGLE_KEYS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
);
let googleKeys: JWTVerifyGetKey | null = null;

export function checkFirebaseSignIn(
  idToken: string,
  projectId: string,
): Promise<FirebasePhoneCheck> {
  googleKeys ??= createRemoteJWKSet(GOOGLE_KEYS_URL);
  return verifyFirebasePhoneToken(idToken, projectId, googleKeys);
}
