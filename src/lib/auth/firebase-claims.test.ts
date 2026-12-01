import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWTPayload,
  SignJWT,
} from "jose";
import { beforeAll, describe, expect, it } from "vitest";

import {
  checkFirebasePhoneClaims,
  FRESH_SIGN_IN_SECONDS,
  verifyFirebasePhoneToken,
} from "./firebase-claims";

const PROJECT = "college-suggester-2026";
const NOW = new Date("2026-12-01T10:00:00Z");
const NOW_S = Math.floor(NOW.getTime() / 1000);

const claims = (overrides: Partial<JWTPayload> = {}): JWTPayload => ({
  sub: "uid-123",
  iat: NOW_S - 30,
  auth_time: NOW_S - 30,
  phone_number: "+919876543210",
  firebase: { sign_in_provider: "phone", identities: {} },
  ...overrides,
});

describe("checkFirebasePhoneClaims", () => {
  it("accepts a fresh phone sign-in and gives the number in our format", () => {
    expect(checkFirebasePhoneClaims(claims(), NOW_S)).toEqual({
      ok: true,
      phone: "919876543210",
      uid: "uid-123",
    });
  });

  it("refuses any other way of signing in to Firebase", () => {
    expect(
      checkFirebasePhoneClaims(
        claims({ firebase: { sign_in_provider: "password" } }),
        NOW_S,
      ),
    ).toEqual({ ok: false, reason: "notPhone" });
    expect(
      checkFirebasePhoneClaims(claims({ firebase: undefined }), NOW_S),
    ).toEqual({ ok: false, reason: "notPhone" });
  });

  it("refuses a number that isn't an Indian mobile", () => {
    for (const phone_number of ["+14155550100", "+911123456789", undefined]) {
      expect(checkFirebasePhoneClaims(claims({ phone_number }), NOW_S)).toEqual(
        { ok: false, reason: "notIndianMobile" },
      );
    }
  });

  it("refuses a code typed more than ten minutes ago", () => {
    const old = NOW_S - FRESH_SIGN_IN_SECONDS - 1;
    expect(
      checkFirebasePhoneClaims(claims({ auth_time: old, iat: old }), NOW_S),
    ).toEqual({ ok: false, reason: "stale" });
  });

  it("refuses times from the future and a missing user", () => {
    expect(
      checkFirebasePhoneClaims(claims({ auth_time: NOW_S + 600 }), NOW_S),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(
      checkFirebasePhoneClaims(claims({ iat: NOW_S + 600 }), NOW_S),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(checkFirebasePhoneClaims(claims({ sub: "" }), NOW_S)).toEqual({
      ok: false,
      reason: "invalid",
    });
  });
});

describe("verifyFirebasePhoneToken", () => {
  let sign: (
    payload: JWTPayload,
    options?: { iss?: string; aud?: string; exp?: number },
  ) => Promise<string>;
  let keys: ReturnType<typeof createLocalJWKSet>;

  beforeAll(async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
    keys = createLocalJWKSet({ keys: [jwk] });
    sign = (payload, options = {}) =>
      new SignJWT(payload)
        .setProtectedHeader({ alg: "RS256", kid: "k1" })
        .setIssuer(options.iss ?? `https://securetoken.google.com/${PROJECT}`)
        .setAudience(options.aud ?? PROJECT)
        .setExpirationTime(options.exp ?? NOW_S + 3600)
        .sign(privateKey);
  });

  it("accepts a token signed by the key, for this project", async () => {
    const result = await verifyFirebasePhoneToken(
      await sign(claims()),
      PROJECT,
      keys,
      NOW,
    );
    expect(result).toMatchObject({ ok: true, phone: "919876543210" });
  });

  it("refuses a token for another project, from another issuer, or expired", async () => {
    for (const options of [
      { aud: "someone-else" },
      { iss: "https://securetoken.google.com/someone-else" },
      { exp: NOW_S - 3600 },
    ]) {
      expect(
        await verifyFirebasePhoneToken(
          await sign(claims(), options),
          PROJECT,
          keys,
          NOW,
        ),
      ).toEqual({ ok: false, reason: "invalid" });
    }
  });

  it("refuses a token signed by any other key", async () => {
    const other = await generateKeyPair("RS256");
    const forged = await new SignJWT(claims())
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(`https://securetoken.google.com/${PROJECT}`)
      .setAudience(PROJECT)
      .setExpirationTime(NOW_S + 3600)
      .sign(other.privateKey);
    expect(await verifyFirebasePhoneToken(forged, PROJECT, keys, NOW)).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("refuses rubbish without trying", async () => {
    expect(await verifyFirebasePhoneToken("", PROJECT, keys, NOW)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(
      await verifyFirebasePhoneToken("x".repeat(9000), PROJECT, keys, NOW),
    ).toEqual({ ok: false, reason: "invalid" });
  });
});
