import { describe, expect, it } from "vitest";

import {
  createSessionToken,
  hashesMatch,
  hashSessionToken,
  looksLikeSessionToken,
  SESSION_DAYS,
  sessionExpiry,
} from "./session-token";

describe("createSessionToken", () => {
  it("is different every time", () => {
    const tokens = new Set(
      Array.from({ length: 100 }, () => createSessionToken()),
    );
    expect(tokens.size).toBe(100);
  });

  it("is long enough not to be worth guessing, and URL-safe", () => {
    const token = createSessionToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("is recognised by our own check", () => {
    expect(looksLikeSessionToken(createSessionToken())).toBe(true);
  });
});

describe("hashSessionToken", () => {
  it("never returns the token itself", () => {
    const token = createSessionToken();
    expect(hashSessionToken(token)).not.toBe(token);
  });

  it("gives the same hash for the same token", () => {
    const token = createSessionToken();
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });

  it("gives different hashes for different tokens", () => {
    expect(hashSessionToken("a")).not.toBe(hashSessionToken("b"));
  });
});

describe("hashesMatch", () => {
  it("accepts the same hash", () => {
    const hash = hashSessionToken("token");
    expect(hashesMatch(hash, hash)).toBe(true);
  });

  it("rejects a different hash", () => {
    expect(hashesMatch(hashSessionToken("a"), hashSessionToken("b"))).toBe(
      false,
    );
  });

  it("rejects values of different lengths without throwing", () => {
    expect(hashesMatch("short", hashSessionToken("a"))).toBe(false);
  });
});

describe("looksLikeSessionToken", () => {
  it.each([null, undefined, 42, "", "short", "has spaces", "a".repeat(200)])(
    "rejects %s before any database work",
    (value) => {
      expect(looksLikeSessionToken(value)).toBe(false);
    },
  );
});

describe("sessionExpiry", () => {
  it("is two weeks from now", () => {
    const start = new Date("2026-09-17T10:00:00Z");
    expect(sessionExpiry(start).toISOString()).toBe("2026-10-01T10:00:00.000Z");
    expect(SESSION_DAYS).toBe(14);
  });
});
