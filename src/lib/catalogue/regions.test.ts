import { describe, expect, it } from "vitest";

import { inRegion, isRegion } from "./regions";

describe("regions", () => {
  it("counts Noida and Greater Noida as Delhi NCR though they are in UP", () => {
    expect(
      inRegion("delhi-ncr", { stateSlug: "uttar-pradesh", citySlug: "noida" }),
    ).toBe(true);
    expect(
      inRegion("delhi-ncr", {
        stateSlug: "uttar-pradesh",
        citySlug: "lucknow",
      }),
    ).toBe(false);
    expect(
      inRegion("delhi-ncr", { stateSlug: "delhi", citySlug: "new-delhi" }),
    ).toBe(true);
  });

  it("counts the five southern states and Puducherry as South India", () => {
    for (const stateSlug of [
      "karnataka",
      "kerala",
      "tamil-nadu",
      "telangana",
      "andhra-pradesh",
      "puducherry",
    ]) {
      expect(inRegion("south-india", { stateSlug, citySlug: "x" })).toBe(true);
    }
    expect(
      inRegion("south-india", { stateSlug: "odisha", citySlug: "x" }),
    ).toBe(false);
  });

  it("knows its own names only", () => {
    expect(isRegion("south-india")).toBe(true);
    expect(isRegion("north")).toBe(false);
  });
});
