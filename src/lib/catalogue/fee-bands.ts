/**
 * The money bands used both to filter the college list by fee and to ask a
 * student their budget on the lead form.
 *
 * They are the same bands on purpose: a student who says "₹1 L – ₹3 L" on the
 * form and then filters the list by the same band must see the same colleges.
 */

export const FEE_BANDS = [
  "under-1l",
  "1l-3l",
  "3l-5l",
  "5l-8l",
  "8l-12l",
  "12l-16l",
  "16l-20l",
  "above-20l",
] as const;

export type FeeBand = (typeof FEE_BANDS)[number];

export type FeeRange = {
  /** Inclusive lower bound in rupees, or null for "no lower bound". */
  min: number | null;
  /** Exclusive upper bound in rupees, or null for "no upper bound". */
  max: number | null;
};

const LAKH = 100_000;

const RANGES: Record<FeeBand, FeeRange> = {
  "under-1l": { min: null, max: LAKH },
  "1l-3l": { min: LAKH, max: 3 * LAKH },
  "3l-5l": { min: 3 * LAKH, max: 5 * LAKH },
  "5l-8l": { min: 5 * LAKH, max: 8 * LAKH },
  // From here the bands are the client's (private B.Tech fees run ₹8–25 L).
  "8l-12l": { min: 8 * LAKH, max: 12 * LAKH },
  "12l-16l": { min: 12 * LAKH, max: 16 * LAKH },
  "16l-20l": { min: 16 * LAKH, max: 20 * LAKH },
  "above-20l": { min: 20 * LAKH, max: null },
};

/**
 * The budget filter on the college list, in the client's five bands. (The
 * enquiry form keeps the finer bands above: a student asking about a diploma
 * needs "under ₹1 L", a B.Tech search doesn't.)
 */
export const SEARCH_BUDGETS = [
  "under-8l",
  "8l-12l",
  "12l-16l",
  "16l-20l",
  "above-20l",
] as const;

export type SearchBudget = (typeof SEARCH_BUDGETS)[number];

const SEARCH_RANGES: Record<SearchBudget, FeeRange> = {
  "under-8l": { min: null, max: 8 * LAKH },
  "8l-12l": RANGES["8l-12l"],
  "12l-16l": RANGES["12l-16l"],
  "16l-20l": RANGES["16l-20l"],
  "above-20l": RANGES["above-20l"],
};

export function searchBudgetRange(budget: SearchBudget): FeeRange {
  return SEARCH_RANGES[budget];
}

export function isFeeBand(value: unknown): value is FeeBand {
  return typeof value === "string" && FEE_BANDS.includes(value as FeeBand);
}

/** The rupee range a band stands for. */
export function feeRange(band: FeeBand): FeeRange {
  return RANGES[band];
}
