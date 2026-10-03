/**
 * Where student sign-in may send someone afterwards: back to the plan they
 * were buying (PAY-01), with the partner code of a payment link if they came
 * through one, the university they were saving (DASH-02), or one of their
 * own pages. Written without a language prefix; anything else, including
 * another site, is refused, so the sign-in page can't be used to bounce
 * people elsewhere. Pure.
 */
const ALLOWED =
  /^\/(?:checkout\/[a-z0-9-]{1,120}(?:\?ref=PT-\d{3,6})?|universities\/[a-z0-9-]{1,120}|student(?:\/[A-Za-z0-9-]{1,40}){0,3})$/;

export function safeStudentNext(input: unknown): string | null {
  return typeof input === "string" && ALLOWED.test(input) ? input : null;
}
