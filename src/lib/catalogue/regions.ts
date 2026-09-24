/**
 * The two regions the client's filter names that a single state can't express.
 * ("Karnataka", "Odisha", "UP"… are already the State filter.)
 *
 * Pure, so the lists are unit-tested. A region is a set of states, plus — for
 * Delhi NCR — the cities around Delhi that sit in other states.
 */

export const REGIONS = ["delhi-ncr", "south-india"] as const;
export type Region = (typeof REGIONS)[number];

type RegionRule = { stateSlugs: string[]; citySlugs: string[] };

export const REGION_RULES: Record<Region, RegionRule> = {
  "delhi-ncr": {
    stateSlugs: ["delhi"],
    citySlugs: [
      "noida",
      "greater-noida",
      "ghaziabad",
      "gurugram",
      "faridabad",
      "sonipat",
      "meerut",
    ],
  },
  "south-india": {
    stateSlugs: [
      "andhra-pradesh",
      "karnataka",
      "kerala",
      "tamil-nadu",
      "telangana",
      "puducherry",
    ],
    citySlugs: [],
  },
};

export function isRegion(value: unknown): value is Region {
  return typeof value === "string" && REGIONS.includes(value as Region);
}

/** Whether a college in this state and city is in the region. */
export function inRegion(
  region: Region,
  place: { stateSlug: string; citySlug: string },
): boolean {
  const rule = REGION_RULES[region];
  return (
    rule.stateSlugs.includes(place.stateSlug) ||
    rule.citySlugs.includes(place.citySlug)
  );
}
