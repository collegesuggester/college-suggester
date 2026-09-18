import { describe, expect, it } from "vitest";

import {
  classifyLeadQuery,
  leadSearchWhere,
  MAX_QUERY_LENGTH,
  normaliseSearchDigits,
} from "./lead-search";

describe("normaliseSearchDigits", () => {
  it.each([
    ["9898989898", "9898989898"],
    ["98989 89898", "9898989898"],
    ["+91 98989-89898", "9898989898"],
    ["919898989898", "9898989898"],
    ["098989 89898", "9898989898"],
    ["0091 98989 89898", "9898989898"],
    ["(0) 98989 89898", "9898989898"],
  ])("reads %s as %s", (input, expected) => {
    expect(normaliseSearchDigits(input)).toBe(expected);
  });

  it("keeps a partial number as typed", () => {
    expect(normaliseSearchDigits("98989")).toBe("98989");
  });

  it("doesn't strip a 91 that is part of the number itself", () => {
    // Ten digits or fewer: "91" here is the start of the number, not a code.
    expect(normaliseSearchDigits("9123456789")).toBe("9123456789");
  });
});

describe("classifyLeadQuery", () => {
  it("treats nothing, or only spaces, as no search", () => {
    expect(classifyLeadQuery("")).toEqual({ kind: "empty" });
    expect(classifyLeadQuery("    ")).toEqual({ kind: "empty" });
    expect(classifyLeadQuery(null)).toEqual({ kind: "empty" });
  });

  it("reads a name as words", () => {
    expect(classifyLeadQuery("Kaushal")).toEqual({
      kind: "name",
      words: ["Kaushal"],
    });
  });

  it("splits a full name so the order doesn't matter", () => {
    expect(classifyLeadQuery("  Kumar   Kaushal ")).toEqual({
      kind: "name",
      words: ["Kumar", "Kaushal"],
    });
  });

  it("keeps names in every script the site supports", () => {
    expect(classifyLeadQuery("रिया शर्मा")).toEqual({
      kind: "name",
      words: ["रिया", "शर्मा"],
    });
  });

  it("keeps a vowel sign at the end of a word", () => {
    // Bengali "া" and Odia "ା" are combining marks, like Hindi "ा".
    expect(classifyLeadQuery("মিতা ଗୀତା")).toEqual({
      kind: "name",
      words: ["মিতা", "ଗୀତା"],
    });
  });

  it("drops stray punctuation around words", () => {
    expect(classifyLeadQuery("Kaushal,")).toEqual({
      kind: "name",
      words: ["Kaushal"],
    });
  });

  it.each([
    ["98989 89898", "9898989898"],
    ["+91 98989-89898", "9898989898"],
    ["098989 89898", "9898989898"],
    ["989", "989"],
  ])("reads %s as a phone number", (input, digits) => {
    expect(classifyLeadQuery(input)).toEqual({ kind: "phone", digits });
  });

  it.each(["9", "98", "+9", "0 9"])(
    "refuses %s: too few digits to narrow anything",
    (input) => {
      expect(classifyLeadQuery(input)).toEqual({ kind: "tooShort" });
    },
  );

  it.each([
    ["LD-000008", "LD-000008"],
    ["ld-8", "LD-000008"],
    ["LD 8", "LD-000008"],
    ["ld8", "LD-000008"],
    ["LD-0000012", "LD-000012"],
    ["LD-1234567", "LD-1234567"],
  ])("reads %s as the lead code %s", (input, code) => {
    expect(classifyLeadQuery(input)).toEqual({ kind: "code", code });
  });

  it("reads anything with an @ as an email", () => {
    expect(classifyLeadQuery("Riya@Example.in")).toEqual({
      kind: "email",
      text: "riya@example.in",
    });
  });

  it("caps a very long paste", () => {
    const query = classifyLeadQuery("a".repeat(500));
    expect(query.kind).toBe("name");
    if (query.kind === "name") {
      expect(query.words[0]).toHaveLength(MAX_QUERY_LENGTH);
    }
  });
});

describe("leadSearchWhere", () => {
  it("adds no filter for an empty search", () => {
    expect(leadSearchWhere("")).toBeNull();
  });

  it("never matches everything for a name — the original bug", () => {
    const where = leadSearchWhere("Kaushal");
    expect(JSON.stringify(where)).not.toContain('"phone"');
    expect(where).toEqual({
      AND: [{ name: { contains: "Kaushal", mode: "insensitive" } }],
    });
  });

  it("needs every word of a name, in any order", () => {
    expect(leadSearchWhere("Kumar Kaushal")).toEqual({
      AND: [
        { name: { contains: "Kumar", mode: "insensitive" } },
        { name: { contains: "Kaushal", mode: "insensitive" } },
      ],
    });
  });

  it("searches the mobile and WhatsApp numbers for a number", () => {
    expect(leadSearchWhere("098989 89898")).toEqual({
      OR: [
        { phone: { contains: "9898989898" } },
        { whatsappPhone: { contains: "9898989898" } },
      ],
    });
  });

  it("finds a lead code exactly", () => {
    expect(leadSearchWhere("ld-8")).toEqual({ code: "LD-000008" });
  });

  it("searches email for an address", () => {
    expect(leadSearchWhere("riya@")).toEqual({
      email: { contains: "riya@", mode: "insensitive" },
    });
  });

  it("matches nothing for a search too short to mean anything", () => {
    expect(leadSearchWhere("9")).toEqual({ id: { in: [] } });
  });
});
