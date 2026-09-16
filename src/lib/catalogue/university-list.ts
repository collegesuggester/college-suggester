import type { SortOption } from "./university-filters";

/**
 * Ordering and paging for a result list. Pure, because "where does an
 * unranked college appear?" and "what is on page 2?" are exactly the rules
 * that quietly go wrong.
 */

/** What a result card needs to sort itself. */
export type SortableUniversity = {
  name: string;
  nirfRank: number | null;
  feeMin: number | null;
  feeMax: number | null;
};

export const PAGE_SIZE = 12;

/** Missing values always sort last: never above a college we do know about. */
function byMissingLast(
  a: number | null,
  b: number | null,
  compare: (x: number, y: number) => number,
): number | null {
  if (a === null && b === null) return null;
  if (a === null) return 1;
  if (b === null) return -1;
  const result = compare(a, b);
  return result === 0 ? null : result;
}

const ascending = (x: number, y: number) => x - y;
const descending = (x: number, y: number) => y - x;

/**
 * Sorts a copy of the list.
 *
 * "Recommended" puts NIRF-ranked colleges first, best rank first, then
 * everything else alphabetically — an honest default that doesn't pretend to
 * rank colleges we have no ranking for. Ties always fall back to the name, so
 * the same search returns the same order every time.
 */
export function sortUniversities<T extends SortableUniversity>(
  universities: T[],
  sort: SortOption,
): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "en");

  return [...universities].sort((a, b) => {
    switch (sort) {
      case "fee-low":
        return byMissingLast(a.feeMin, b.feeMin, ascending) ?? byName(a, b);
      case "fee-high":
        return byMissingLast(a.feeMax, b.feeMax, descending) ?? byName(a, b);
      case "rank":
      case "recommended":
        return byMissingLast(a.nirfRank, b.nirfRank, ascending) ?? byName(a, b);
    }
  });
}

export type Page<T> = {
  items: T[];
  page: number;
  pageCount: number;
  total: number;
};

/**
 * One page of results. A page number past the end returns the last page rather
 * than an empty list, so an old link or a shrinking catalogue still shows
 * something useful.
 */
export function paginate<T>(
  items: T[],
  page: number,
  pageSize = PAGE_SIZE,
): Page<T> {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page)), pageCount);
  const start = (current - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    page: current,
    pageCount,
    total,
  };
}
