/**
 * The money bands used both to filter the college list by fee and to ask a
 * student their budget on the lead form.
 *
 * They are the same bands on purpose: a student who says "₹1 L – ₹3 L" on the
 * form and then filters the list by the same band must see the same colleges.
 */

export const FEE_BANDS = ["under-1l", "1l-3l", "3l-5l", "above-5l"] as const;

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
  "above-5l": { min: 5 * LAKH, max: null },
};

export function isFeeBand(value: unknown): value is FeeBand {
  return typeof value === "string" && FEE_BANDS.includes(value as FeeBand);
}

/** The rupee range a band stands for. */
export function feeRange(band: FeeBand): FeeRange {
  return RANGES[band];
}
