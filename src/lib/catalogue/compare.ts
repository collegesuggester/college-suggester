/**
 * Comparing two or three colleges (CMP-01…03).
 *
 * The address holds the colleges in alphabetical order, so "KIIT vs SOA" and
 * "SOA vs KIIT" are one page with one address rather than pages competing in
 * search results. Pure, so the rule is unit-tested.
 */

const SEPARATOR = "-vs-";

/** At most this many colleges side by side: more no longer fits a phone. */
export const MAX_COMPARE = 3;

const isSlug = (slug: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

/**
 * The canonical address for two or three colleges, whichever order they were
 * chosen in. Empty choices are skipped; a college chosen twice, or fewer
 * than two different ones, gives null.
 */
export function compareSlug(slugs: string[]): string | null {
  const chosen = slugs.map((slug) => slug.trim().toLowerCase()).filter(Boolean);
  if (chosen.length < 2 || chosen.length > MAX_COMPARE) return null;
  if (new Set(chosen).size !== chosen.length) return null;
  if (!chosen.every(isSlug)) return null;
  return [...chosen].sort().join(SEPARATOR);
}

/** The two-college form of compareSlug. */
export function comparePairSlug(a: string, b: string): string | null {
  return compareSlug([a, b]);
}

/**
 * Reads the colleges out of an address: two or three slugs, all different.
 * Anything else is not a comparison and the page 404s rather than guessing.
 */
export function parseCompare(pair: string): string[] | null {
  const slugs = pair.trim().toLowerCase().split(SEPARATOR);
  if (slugs.length < 2 || slugs.length > MAX_COMPARE) return null;
  if (!slugs.every(isSlug)) return null;
  if (new Set(slugs).size !== slugs.length) return null;
  return slugs;
}

export type ComparePair = { a: string; b: string };

/** The first two colleges of an address (kept for two-college callers). */
export function parseComparePair(pair: string): ComparePair | null {
  const slugs = parseCompare(pair);
  return slugs?.length === 2 ? { a: slugs[0]!, b: slugs[1]! } : null;
}

/** True when the address already has the colleges in alphabetical order. */
export function isCanonicalPair(pair: string): boolean {
  const slugs = parseCompare(pair);
  return slugs !== null && compareSlug(slugs) === pair;
}
