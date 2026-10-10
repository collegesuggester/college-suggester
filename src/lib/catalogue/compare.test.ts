import { describe, expect, it } from "vitest";

import {
  comparePairSlug,
  compareSlug,
  isCanonicalPair,
  parseCompare,
  parseComparePair,
} from "./compare";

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

describe("three colleges", () => {
  it("gives one alphabetical address, whatever the order", () => {
    expect(compareSlug(["soa", "kiit", "cv-raman"])).toBe(
      "cv-raman-vs-kiit-vs-soa",
    );
    expect(compareSlug(["kiit", "soa", "cv-raman"])).toBe(
      compareSlug(["cv-raman", "soa", "kiit"]),
    );
  });

  it("skips an empty third choice", () => {
    expect(compareSlug(["soa", "kiit", ""])).toBe("kiit-vs-soa");
  });

  it("refuses a college twice, one alone, or more than three", () => {
    expect(compareSlug(["kiit", "soa", "kiit"])).toBeNull();
    expect(compareSlug(["kiit", "", ""])).toBeNull();
    expect(compareSlug(["a", "b", "c", "d"])).toBeNull();
  });

  it("reads them back out of the address", () => {
    expect(parseCompare("cv-raman-vs-kiit-vs-soa")).toEqual([
      "cv-raman",
      "kiit",
      "soa",
    ]);
    expect(parseCompare("a-vs-b-vs-c-vs-d")).toBeNull();
    expect(parseCompare("a-vs-b-vs-a")).toBeNull();
    expect(isCanonicalPair("cv-raman-vs-kiit-vs-soa")).toBe(true);
    expect(isCanonicalPair("soa-vs-kiit-vs-cv-raman")).toBe(false);
  });
});
