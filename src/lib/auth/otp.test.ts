import { describe, expect, it } from "vitest";

import {
  challengeState,
  generateOtpCode,
  hashOtpCode,
  looksLikeOtpCode,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_HOUR,
  otpCodeMatches,
  otpSecret,
  secondsUntilResend,
} from "./otp";

const SECRET = "x".repeat(32);
const PHONE = "919876543210";

describe("generateOtpCode", () => {
  it("is always 6 digits, keeping leading zeros", () => {
    expect(generateOtpCode(() => 4271)).toBe("004271");
    expect(generateOtpCode(() => 999999)).toBe("999999");
    for (let i = 0; i < 50; i++) {
      expect(generateOtpCode()).toMatch(/^\d{6}$/);
    }
  });
});

describe("looksLikeOtpCode", () => {
  it("accepts exactly six digits", () => {
    expect(looksLikeOtpCode("123456")).toBe(true);
    for (const bad of ["12345", "1234567", "12 456", "abcdef", ""]) {
      expect(looksLikeOtpCode(bad)).toBe(false);
    }
  });
});

describe("hashing and matching", () => {
  it("matches the right code for the right number only", () => {
    const stored = hashOtpCode(PHONE, "123456", SECRET);
    expect(otpCodeMatches(stored, PHONE, "123456", SECRET)).toBe(true);
    expect(otpCodeMatches(stored, PHONE, "123457", SECRET)).toBe(false);
    expect(otpCodeMatches(stored, "919876543211", "123456", SECRET)).toBe(
      false,
    );
    expect(otpCodeMatches(stored, PHONE, "123456", "y".repeat(32))).toBe(false);
  });

  it("never stores the code itself", () => {
    expect(hashOtpCode(PHONE, "123456", SECRET)).not.toContain("123456");
  });

  it("ignores a malformed code without comparing", () => {
    const stored = hashOtpCode(PHONE, "123456", SECRET);
    expect(otpCodeMatches(stored, PHONE, "12345a", SECRET)).toBe(false);
  });
});

describe("otpSecret", () => {
  it("uses a long enough OTP_SECRET", () => {
    expect(otpSecret({ NODE_ENV: "production", OTP_SECRET: SECRET })).toBe(
      SECRET,
    );
  });

  it("refuses to run a live server without one", () => {
    expect(otpSecret({ NODE_ENV: "production" })).toBeNull();
    expect(otpSecret({ NODE_ENV: "production", OTP_SECRET: "short" })).toBe(
      null,
    );
  });

  it("allows a throwaway key in development and log-only test builds", () => {
    expect(otpSecret({ NODE_ENV: "development" })).toBeTruthy();
    expect(
      otpSecret({ NODE_ENV: "production", OTP_SENDER: "log" }),
    ).toBeTruthy();
  });
});

describe("challengeState", () => {
  const now = new Date("2026-10-01T10:00:00Z");
  const later = new Date("2026-10-01T10:05:00Z");

  it("is fine while fresh and unused", () => {
    expect(
      challengeState({ expiresAt: later, attempts: 0, consumedAt: null }, now),
    ).toBe("ok");
  });

  it("expires, burns after too many tries, and works once", () => {
    expect(
      challengeState({ expiresAt: now, attempts: 0, consumedAt: null }, now),
    ).toBe("expired");
    expect(
      challengeState(
        { expiresAt: later, attempts: OTP_MAX_ATTEMPTS, consumedAt: null },
        now,
      ),
    ).toBe("tooManyAttempts");
    expect(
      challengeState({ expiresAt: later, attempts: 0, consumedAt: now }, now),
    ).toBe("used");
  });
});

describe("secondsUntilResend", () => {
  const now = new Date("2026-10-01T10:00:00Z");
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

  it("lets the first code go at once", () => {
    expect(secondsUntilResend([], now)).toEqual({ wait: 0, reason: null });
  });

  it("asks for 30 seconds between codes", () => {
    expect(secondsUntilResend([ago(10)], now)).toEqual({
      wait: 20,
      reason: "cooldown",
    });
    expect(secondsUntilResend([ago(31)], now).wait).toBe(0);
  });

  it("caps codes per number per hour", () => {
    const sent = Array.from({ length: OTP_MAX_SENDS_PER_HOUR }, (_, i) =>
      ago(60 + i * 600),
    );
    const result = secondsUntilResend(sent, now);
    expect(result.reason).toBe("hourly");
    expect(result.wait).toBeGreaterThan(0);
    // Older sends than an hour don't count.
    expect(secondsUntilResend([ago(60), ago(4000), ago(5000)], now).wait).toBe(
      0,
    );
  });
});
