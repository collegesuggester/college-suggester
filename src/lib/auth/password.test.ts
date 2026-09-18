import { describe, expect, it } from "vitest";

import {
  generateTemporaryPassword,
  hashPassword,
  MIN_PASSWORD_LENGTH,
  passwordProblem,
  verifyPassword,
} from "./password";

describe("hashPassword", () => {
  it("produces an argon2id hash", async () => {
    expect(await hashPassword("correct horse battery")).toMatch(
      /^\$argon2id\$/,
    );
  });

  it("salts every hash, so the same password hashes differently", async () => {
    const [first, second] = await Promise.all([
      hashPassword("correct horse battery"),
      hashPassword("correct horse battery"),
    ]);
    expect(first).not.toBe(second);
  });

  it("never stores the password itself", async () => {
    expect(await hashPassword("correct horse battery")).not.toContain(
      "correct horse battery",
    );
  });
});

describe("verifyPassword", () => {
  it("accepts the right password", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword(stored, "correct horse battery")).toBe(true);
  });

  it("rejects the wrong one", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword(stored, "Correct horse battery")).toBe(false);
    expect(await verifyPassword(stored, "")).toBe(false);
  });

  it("fails rather than throws when there is no hash to check", async () => {
    expect(await verifyPassword(null, "anything")).toBe(false);
    expect(await verifyPassword(undefined, "anything")).toBe(false);
  });

  it("fails rather than throws on a corrupted hash", async () => {
    expect(await verifyPassword("not-a-hash", "anything")).toBe(false);
  });
});

describe("passwordProblem", () => {
  it("accepts a long enough password", () => {
    expect(passwordProblem("a".repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });

  it("rejects a short one", () => {
    expect(passwordProblem("a".repeat(MIN_PASSWORD_LENGTH - 1))).toBe(
      "tooShort",
    );
  });

  it("rejects an absurdly long one, which is a denial-of-service, not a password", () => {
    expect(passwordProblem("a".repeat(500))).toBe("tooLong");
  });
});

describe("generateTemporaryPassword", () => {
  it("is long enough to pass our own rules", () => {
    expect(passwordProblem(generateTemporaryPassword())).toBeNull();
  });

  it("is different every time", () => {
    const passwords = new Set(
      Array.from({ length: 50 }, () => generateTemporaryPassword()),
    );
    expect(passwords.size).toBe(50);
  });

  it("uses only characters that survive being read out or pasted", () => {
    expect(generateTemporaryPassword()).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
