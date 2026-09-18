import { randomBytes } from "node:crypto";

import { hash, verify } from "@node-rs/argon2";

/**
 * Password hashing (argon2id).
 *
 * argon2id is what OWASP recommends first for new applications: it is
 * deliberately slow and memory-hungry, so a stolen table of hashes is
 * expensive to attack even with good hardware. The settings below are OWASP's
 * baseline — 19 MiB of memory, two passes.
 *
 * Every hash carries its own salt and its settings inside the string, so the
 * cost can be raised later without invalidating anyone's password.
 */
const OPTIONS = {
  memoryCost: 19_456, // KiB
  timeCost: 2,
  parallelism: 1,
} as const;

/** Long enough to matter, short enough not to be a denial-of-service. */
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

/**
 * Checks a password. Never throws: a hash that is missing or malformed is a
 * failed sign-in, not an error page — and not a hint about which it was.
 */
export async function verifyPassword(
  storedHash: string | null | undefined,
  password: string,
): Promise<boolean> {
  if (!storedHash || !password) return false;
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}

/**
 * What a password must be, in plain rules rather than a strength meter:
 * length does more for safety than forcing a symbol into the middle of a word.
 */
export function passwordProblem(
  password: string,
): "tooShort" | "tooLong" | null {
  if (password.length < MIN_PASSWORD_LENGTH) return "tooShort";
  if (password.length > MAX_PASSWORD_LENGTH) return "tooLong";
  return null;
}

/**
 * A temporary password for a new account: long, random, and useless after the
 * first sign-in, because the person must choose their own (PRT-12).
 */
export function generateTemporaryPassword(): string {
  return randomBytes(12).toString("base64url");
}
