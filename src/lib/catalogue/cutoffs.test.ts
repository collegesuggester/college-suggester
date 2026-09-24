import { describe, expect, it } from "vitest";

import {
  bestChance,
  chanceFor,
  parseCandidateCount,
  percentileToRank,
  type CutoffRow,
} from "./cutoffs";

const row = (overrides: Partial<CutoffRow> = {}): CutoffRow => ({
  examSlug: "jee-main",
  examName: "JEE Main",
  year: 2025,
  category: "general",
  openingRank: null,
  closingRank: 100_000,
  ...overrides,
});

describe("percentileToRank", () => {
  it("turns a percentile into the rank it stands for", () => {
    expect(percentileToRank(99, 1_000_000)).toBe(10_000);
    expect(percentileToRank(90, 1_000_000)).toBe(100_000);
  });

  it("never gives rank 0, and never guesses the candidate count", () => {
    expect(percentileToRank(100, 1_000_000)).toBe(1);
    expect(percentileToRank(90, null)).toBeNull();
  });

  it("refuses a percentile outside 0 to 100", () => {
    expect(percentileToRank(101, 1_000_000)).toBeNull();
    expect(percentileToRank(-1, 1_000_000)).toBeNull();
    expect(percentileToRank(Number.NaN, 1_000_000)).toBeNull();
  });
});

describe("parseCandidateCount", () => {
  it("reads a sensible count and nothing else", () => {
    expect(parseCandidateCount({ candidates: 1_300_000 })).toBe(1_300_000);
    expect(parseCandidateCount({ candidates: null })).toBeNull();
    expect(parseCandidateCount({ candidates: 12 })).toBeNull();
    expect(parseCandidateCount({ candidates: "1300000" })).toBeNull();
    expect(parseCandidateCount(undefined)).toBeNull();
  });
});

describe("chanceFor", () => {
  it("says nothing without a cutoff", () => {
    expect(chanceFor(50_000, [])).toBeNull();
    expect(chanceFor(50_000, [row({ category: "sc" })])).toBeNull();
  });

  it("is likely inside 90% of the closing rank, possible up to 110%", () => {
    expect(chanceFor(90_000, [row()])).toBe("likely");
    expect(chanceFor(95_000, [row()])).toBe("possible");
    expect(chanceFor(110_000, [row()])).toBe("possible");
    expect(chanceFor(111_000, [row()])).toBeNull();
  });

  it("uses the newest year on file", () => {
    const rows = [
      row({ year: 2024, closingRank: 500_000 }),
      row({ year: 2025, closingRank: 50_000 }),
    ];
    expect(chanceFor(200_000, rows)).toBeNull();
  });
});

describe("bestChance", () => {
  it("takes the best across a college's courses", () => {
    expect(
      bestChance(90_000, [
        { cutoffs: [row({ closingRank: 10_000 })] },
        { cutoffs: [row({ closingRank: 95_000 })] },
      ]),
    ).toBe("possible");
    expect(
      bestChance(90_000, [
        { cutoffs: [row({ closingRank: 95_000 })] },
        { cutoffs: [row({ closingRank: 200_000 })] },
      ]),
    ).toBe("likely");
    expect(bestChance(90_000, [{ cutoffs: [] }])).toBeNull();
  });
});
