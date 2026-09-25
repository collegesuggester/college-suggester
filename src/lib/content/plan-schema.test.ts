import { describe, expect, it } from "vitest";

import { parsePlan, splitFeatures, toPaise } from "./plan-schema";

const good = {
  name: "Standard",
  tagline: "",
  priceRupees: "₹4,999",
  features: "Personal call\n\n  College list  \nAdmission tips",
  termsText: "",
  includesDedicatedMentor: "",
  isMostPopular: "on",
};

describe("parsePlan", () => {
  it("reads a plan the way the client writes it", () => {
    expect(parsePlan(good)).toEqual({
      ok: true,
      values: {
        name: "Standard",
        tagline: null,
        priceRupees: 4999,
        features: ["Personal call", "College list", "Admission tips"],
        termsText: null,
        includesDedicatedMentor: false,
        isMostPopular: true,
      },
    });
  });

  it("refuses a missing name, a nonsense price and too many features", () => {
    const result = parsePlan({
      ...good,
      name: "",
      priceRupees: "cheap",
      features: Array.from({ length: 13 }, (_, i) => `Feature ${i}`).join("\n"),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toMatch(/plan.s name/);
      expect(result.errors.priceRupees).toMatch(/price/);
      expect(result.errors.features).toMatch(/at most 12/);
    }
  });

  it("refuses a price with paise and one that is out of range", () => {
    expect(parsePlan({ ...good, priceRupees: "49.5" }).ok).toBe(false);
    expect(parsePlan({ ...good, priceRupees: "-1" }).ok).toBe(false);
    expect(parsePlan({ ...good, priceRupees: "0" }).ok).toBe(true);
  });
});

describe("splitFeatures and toPaise", () => {
  it("splits on lines and drops blanks", () => {
    expect(splitFeatures("a\r\n\r\nb ")).toEqual(["a", "b"]);
  });

  it("stores rupees as paise", () => {
    expect(toPaise(4999)).toBe(499_900);
    expect(toPaise(0)).toBe(0);
  });
});
