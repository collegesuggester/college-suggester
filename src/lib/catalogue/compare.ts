/**
 * Comparing two colleges (CMP-01…03).
 *
 * The address holds both colleges in alphabetical order, so "KIIT vs SOA" and
 * "SOA vs KIIT" are one page with one address rather than two pages competing
 * in search results. Pure, so the rule is unit-tested.
 */

const SEPARATOR = "-vs-";

/** The canonical address for a pair, whichever order they were chosen in. */
export function comparePairSlug(a: string, b: string): string | null {
  const first = a.trim().toLowerCase();
  const second = b.trim().toLowerCase();
  if (!first || !second || first === second) return null;

  return first < second
    ? `${first}${SEPARATOR}${second}`
    : `${second}${SEPARATOR}${first}`;
}

export type ComparePair = { a: string; b: string };

/**
 * Reads the two slugs out of an address.
 *
 * A college slug can itself contain "-vs-" only in theory, so the split is on
 * the first separator and both halves must look like slugs; anything else is
 * not a comparison and the page 404s rather than guessing.
 */
export function parseComparePair(pair: string): ComparePair | null {
  const value = pair.trim().toLowerCase();
  const index = value.indexOf(SEPARATOR);
  if (index <= 0) return null;

  const a = value.slice(0, index);
  const b = value.slice(index + SEPARATOR.length);
  const isSlug = (slug: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

  if (!isSlug(a) || !isSlug(b) || a === b) return null;
  return { a, b };
}

/** True when the address already has the two colleges the right way round. */
export function isCanonicalPair(pair: string): boolean {
  const parsed = parseComparePair(pair);
  return parsed !== null && comparePairSlug(parsed.a, parsed.b) === pair;
}
