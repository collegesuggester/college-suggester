/**
 * Following old addresses to where they lead now (ADM-09). Pure, so the
 * rules are unit-tested; redirects.ts does the database part.
 *
 * A page renamed twice and then archived leaves a chain:
 *   /universities/a → /universities/b → /universities/c → /universities/state/odisha
 * Visitors should land on the end in one hop, not bounce through each step.
 * A loop (only possible through a bad edit) must never hang the page.
 */

export const MAX_REDIRECT_HOPS = 5;

export function followRedirects(
  start: string,
  lookup: (path: string) => string | undefined,
): string | null {
  const seen = new Set([start]);
  let path = start;

  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop++) {
    const next = lookup(path);
    if (next === undefined) return path === start ? null : path;
    if (seen.has(next)) return null;
    seen.add(next);
    path = next;
  }

  // Too long to be deliberate; send people to the last step we reached.
  return path;
}
