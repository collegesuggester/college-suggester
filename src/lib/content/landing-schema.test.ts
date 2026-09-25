import { describe, expect, it } from "vitest";

import { parseLanding, RESERVED_SLUGS, slugProblem } from "./landing-schema";

describe("slugProblem", () => {
  it("accepts a campaign address", () => {
    expect(slugProblem("btech-admission-2026")).toBeNull();
  });

  it("refuses shapes that aren't addresses", () => {
    for (const slug of [
      "ab",
      "Has Caps",
      "a_b_c",
      "-start",
      "end-",
      "x".repeat(61),
    ]) {
      expect(slugProblem(slug)).toMatch(/lowercase letters/);
    }
  });

  it("refuses the website's own addresses and the language codes", () => {
    for (const slug of [
      "admin",
      "universities",
      "hi",
      "privacy-policy",
      "thank-you",
    ]) {
      expect(slugProblem(slug)).toMatch(/another page/);
    }
    expect(RESERVED_SLUGS.has("student")).toBe(true);
  });
});

describe("parseLanding", () => {
  it("reads a page, splitting the reasons into lines", () => {
    const result = parseLanding({
      headline: "B.Tech admissions 2026",
      subheadline: "",
      bullets: "Free counselling\n\n  Verified fees  \n",
      formTitle: "",
      seoTitle: "",
      seoDescription: "",
      isIndexable: "on",
    });
    expect(result).toEqual({
      ok: true,
      values: {
        headline: "B.Tech admissions 2026",
        subheadline: null,
        bullets: ["Free counselling", "Verified fees"],
        formTitle: null,
        seoTitle: null,
        seoDescription: null,
        isIndexable: true,
      },
    });
  });

  it("needs a headline and keeps the reasons few", () => {
    const result = parseLanding({
      headline: "",
      bullets: Array.from({ length: 9 }, (_, i) => `Reason ${i}`).join("\n"),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.headline).toMatch(/headline/);
      expect(result.errors.bullets).toMatch(/at most 8/);
    }
  });

  it("is not indexed unless ticked", () => {
    expect(parseLanding({ headline: "A good headline" })).toMatchObject({
      ok: true,
      values: { isIndexable: false },
    });
  });
});
