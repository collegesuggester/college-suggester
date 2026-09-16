import { describe, expect, it } from "vitest";

import { comparePairSlug, isCanonicalPair, parseComparePair } from "./compare";

describe("comparePairSlug", () => {
  it("puts the two colleges in alphabetical order", () => {
    expect(comparePairSlug("soa-bhubaneswar", "kiit-bhubaneswar")).toBe(
      "kiit-bhubaneswar-vs-soa-bhubaneswar",
    );
  });

  it("gives the same address whichever order they were chosen in", () => {
    expect(comparePairSlug("a-college", "b-college")).toBe(
      comparePairSlug("b-college", "a-college"),
    );
  });

  it("refuses to compare a college with itself", () => {
    expect(comparePairSlug("kiit-bhubaneswar", "kiit-bhubaneswar")).toBeNull();
  });

  it("refuses when one is missing", () => {
    expect(comparePairSlug("kiit-bhubaneswar", "")).toBeNull();
    expect(comparePairSlug("", "  ")).toBeNull();
  });
});

describe("parseComparePair", () => {
  it("reads both colleges out of the address", () => {
    expect(parseComparePair("kiit-bhubaneswar-vs-soa-bhubaneswar")).toEqual({
      a: "kiit-bhubaneswar",
      b: "soa-bhubaneswar",
    });
  });

  it.each([
    ["kiit-bhubaneswar", "no separator"],
    ["-vs-soa", "nothing before the separator"],
    ["kiit-vs-", "nothing after it"],
    ["kiit-vs-kiit", "the same college twice"],
    ["kiit vs soa", "spaces instead of a slug"],
    ["../etc-vs-passwd", "not slug-shaped"],
  ])("returns nothing for %s (%s)", (pair) => {
    expect(parseComparePair(pair)).toBeNull();
  });
});

describe("isCanonicalPair", () => {
  it("accepts the alphabetical address", () => {
    expect(isCanonicalPair("kiit-bhubaneswar-vs-soa-bhubaneswar")).toBe(true);
  });

  it("rejects the reversed one, so it can be redirected", () => {
    expect(isCanonicalPair("soa-bhubaneswar-vs-kiit-bhubaneswar")).toBe(false);
  });

  it("rejects an address that isn't a pair at all", () => {
    expect(isCanonicalPair("kiit-bhubaneswar")).toBe(false);
  });
});
