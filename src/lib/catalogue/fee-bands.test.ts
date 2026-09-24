import { describe, expect, it } from "vitest";

import { FEE_BANDS, feeRange, isFeeBand } from "./fee-bands";

describe("fee bands", () => {
  it("covers every rupee amount exactly once, with no gap and no overlap", () => {
    const ranges = FEE_BANDS.map(feeRange);

    expect(ranges[0]?.min).toBeNull();
    expect(ranges.at(-1)?.max).toBeNull();

    for (let index = 1; index < ranges.length; index += 1) {
      expect(ranges[index]?.min).toBe(ranges[index - 1]?.max);
    }
  });

  it("puts a lakh in the 1L–3L band, not in 'under 1 lakh'", () => {
    expect(feeRange("under-1l").max).toBe(100_000);
    expect(feeRange("1l-3l").min).toBe(100_000);
  });

  it("has the client's private-college bands, ₹8 L to ₹20 L and above", () => {
    expect(feeRange("8l-12l")).toEqual({ min: 800_000, max: 1_200_000 });
    expect(feeRange("16l-20l")).toEqual({ min: 1_600_000, max: 2_000_000 });
    expect(feeRange("above-20l")).toEqual({ min: 2_000_000, max: null });
  });

  it("recognises its own band names and nothing else", () => {
    expect(isFeeBand("3l-5l")).toBe(true);
    expect(isFeeBand("under-2l")).toBe(false);
    expect(isFeeBand(null)).toBe(false);
    expect(isFeeBand(100_000)).toBe(false);
  });
});
