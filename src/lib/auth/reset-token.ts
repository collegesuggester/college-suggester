import { looksLikeSessionToken } from "./session-token";

/**
 * Password-reset links (PRT "Forgot password", docs/02). Pure, so the rules
 * are unit-tested.
 *
 * The link carries a long random token (the same kind as a session token).
 * The database keeps only its hash, so a copy of the table is not a set of
 * working links. A link works once, for an hour, and asking for a new one
 * cancels the old one.
 */

export const RESET_TOKEN_MINUTES = 60;

export function resetExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + RESET_TOKEN_MINUTES * 60_000);
}

export type ResetTokenState = { expiresAt: Date; usedAt: Date | null };

/** Whether a stored token may still be used. */
export function isResetUsable(
  token: ResetTokenState,
  now: Date = new Date(),
): boolean {
  return token.usedAt === null && token.expiresAt.getTime() > now.getTime();
}

/** A value that looks nothing like our tokens is refused before any lookup. */
export function looksLikeResetToken(value: unknown): value is string {
  return looksLikeSessionToken(value);
}

/** The address a person types: trimmed, lower-case, and shaped like an email. */
export function normaliseResetEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : null;
}
