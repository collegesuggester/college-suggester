import { describe, expect, it } from "vitest";

import {
  isResetUsable,
  looksLikeResetToken,
  normaliseResetEmail,
  RESET_TOKEN_MINUTES,
  resetExpiry,
} from "./reset-token";
import { createSessionToken } from "./session-token";

describe("resetExpiry and isResetUsable", () => {
  const now = new Date("2026-09-25T10:00:00Z");

  it("lasts an hour", () => {
    expect(resetExpiry(now).getTime() - now.getTime()).toBe(
      RESET_TOKEN_MINUTES * 60_000,
    );
  });

  it("works while unused and unexpired", () => {
    expect(
      isResetUsable({ expiresAt: resetExpiry(now), usedAt: null }, now),
    ).toBe(true);
  });

  it("stops working once used, or after the hour", () => {
    expect(
      isResetUsable({ expiresAt: resetExpiry(now), usedAt: new Date() }, now),
    ).toBe(false);
    const later = new Date(now.getTime() + 61 * 60_000);
    expect(
      isResetUsable({ expiresAt: resetExpiry(now), usedAt: null }, later),
    ).toBe(false);
  });
});

describe("looksLikeResetToken", () => {
  it("accepts one of ours and refuses everything else", () => {
    expect(looksLikeResetToken(createSessionToken())).toBe(true);
    for (const bad of [
      "",
      "short",
      "a b",
      "../../etc",
      null,
      12,
      "x".repeat(200),
    ]) {
      expect(looksLikeResetToken(bad)).toBe(false);
    }
  });
});

describe("normaliseResetEmail", () => {
  it("trims and lower-cases an email, and refuses non-emails", () => {
    expect(normaliseResetEmail("  Asha@Example.IN ")).toBe("asha@example.in");
    expect(normaliseResetEmail("nope")).toBeNull();
    expect(normaliseResetEmail(undefined)).toBeNull();
  });
});
