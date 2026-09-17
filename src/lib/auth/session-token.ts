import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Session tokens.
 *
 * The browser holds a random token; the database holds only its SHA-256 hash.
 * So a copy of the sessions table — from a backup, a log, or a read-only
 * database leak — is not a set of working sessions. Hashing is enough here
 * (unlike passwords) because the token is long and random, not something a
 * person chose.
 */

/** 256 bits of randomness: not worth guessing. */
const TOKEN_BYTES = 32;

export const SESSION_COOKIE = "cs_session";

/** How long a signed-in browser stays signed in. */
export const SESSION_DAYS = 14;

export function createSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Compares two hashes without leaking, through timing, how much of the value
 * matched. Mismatched lengths are rejected first, which `timingSafeEqual`
 * requires anyway.
 */
export function hashesMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function sessionExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

/** A token that looks nothing like ours is rejected before any database work. */
export function looksLikeSessionToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{40,64}$/.test(value);
}
