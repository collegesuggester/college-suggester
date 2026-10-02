/**
 * Where student sign-in may send someone afterwards (PAY-01: choose a plan,
 * sign in, carry on to the checkout). Only the student's own pages, written
 * without a language prefix: anything else, including another site, is
 * refused, so the sign-in page can't be used to bounce people elsewhere.
 * Pure.
 */
const ALLOWED =
  /^\/(?:checkout\/[a-z0-9-]{1,120}|student(?:\/[A-Za-z0-9-]{1,40}){0,3})$/;

export function safeStudentNext(input: unknown): string | null {
  return typeof input === "string" && ALLOWED.test(input) ? input : null;
}
