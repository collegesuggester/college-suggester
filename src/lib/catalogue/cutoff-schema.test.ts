import { describe, expect, it } from "vitest";

import { parseCutoff } from "./cutoff-schema";

const minimal = {
  universityCourseId: "0192a5c0-1111-7000-8000-000000000001",
  examSlug: "jee-main",
  year: "2025",
  category: "general",
  closingRank: "45,000",
  sourceUrl: "josaa.nic.in/results",
};

function valuesFor(overrides: Record<string, unknown> = {}) {
  const result = parseCutoff({ ...minimal, ...overrides });
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.values;
}

function errorsFor(overrides: Record<string, unknown>) {
  const result = parseCutoff({ ...minimal, ...overrides });
  if (result.ok) throw new Error("expected errors");
  return result.errors as Record<string, string>;
}

describe("parseCutoff", () => {
  it("accepts a closing rank with its official source", () => {
    const values = valuesFor();
    expect(values.closingRank).toBe(45_000);
    expect(values.openingRank).toBeNull();
    expect(values.year).toBe(2025);
    expect(values.sourceUrl).toBe("https://josaa.nic.in/results");
  });

  it("needs a source: nothing is entered from memory", () => {
    expect(errorsFor({ sourceUrl: "" }).sourceUrl).toMatch(
      /Source is required/,
    );
  });

  it("refuses a missing or nonsense rank", () => {
    expect(errorsFor({ closingRank: "" }).closingRank).toMatch(/required/);
    expect(errorsFor({ closingRank: "0" }).closingRank).toMatch(/1 or more/);
    expect(errorsFor({ closingRank: "4.5" }).closingRank).toMatch(/whole/);
  });

  it("refuses an opening rank above the closing rank", () => {
    expect(
      errorsFor({ openingRank: "50000", closingRank: "45000" }).openingRank,
    ).toMatch(/can't be above/);
    expect(valuesFor({ openingRank: "1,200" }).openingRank).toBe(1_200);
  });

  it("refuses a year that can't be a counselling year", () => {
    expect(errorsFor({ year: "1999" }).year).toMatch(/before 2000/);
    expect(errorsFor({ year: "2999" }).year).toMatch(/after next year/);
  });

  it("only takes the known seat categories", () => {
    expect(errorsFor({ category: "open" }).category).toMatch(/seat category/);
    expect(valuesFor({ category: "ews" }).category).toBe("ews");
  });
});
