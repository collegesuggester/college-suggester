import { describe, expect, it } from "vitest";

import { parseJeeSetting } from "./jee-setting-schema";

describe("parseJeeSetting", () => {
  it("accepts a count with its year and source", () => {
    const result = parseJeeSetting({
      candidates: "13,00,000",
      year: "2025",
      sourceUrl: "jeemain.nta.nic.in/result",
    });
    expect(result).toEqual({
      ok: true,
      values: {
        candidates: 1_300_000,
        year: 2025,
        sourceUrl: "https://jeemain.nta.nic.in/result",
      },
    });
  });

  it("accepts all blank: it switches the percentile box off", () => {
    expect(
      parseJeeSetting({ candidates: "", year: "", sourceUrl: "" }),
    ).toEqual({
      ok: true,
      values: { candidates: null, year: null, sourceUrl: null },
    });
  });

  it("needs a year and a source once there is a count", () => {
    const result = parseJeeSetting({ candidates: "1300000" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.year).toMatch(/which year/);
      expect(result.errors.sourceUrl).toMatch(/Source is required/);
    }
  });

  it("refuses a count that can't be real", () => {
    const result = parseJeeSetting({
      candidates: "12",
      year: "2025",
      sourceUrl: "https://jeemain.nta.nic.in",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.candidates).toMatch(/below 1000/);
  });
});
