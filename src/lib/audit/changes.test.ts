import { describe, expect, it } from "vitest";

import {
  changedFields,
  describeFields,
  MAX_TEXT,
  normalise,
  PERSONAL_FIELDS,
} from "./changes";

describe("normalise", () => {
  it("treats empty text, null and undefined all as empty", () => {
    expect(normalise("")).toBeNull();
    expect(normalise(null)).toBeNull();
    expect(normalise(undefined)).toBeNull();
  });

  it("keeps a date as its day", () => {
    expect(normalise(new Date("2026-09-25T00:00:00Z"))).toBe("2026-09-25");
    expect(normalise(new Date("not a date"))).toBeNull();
  });

  it("turns a Prisma Decimal into its number", () => {
    expect(normalise({ toNumber: () => 92.5 })).toBe(92.5);
  });

  it("shortens very long text", () => {
    const text = normalise("x".repeat(MAX_TEXT + 50)) as string;
    expect(text).toHaveLength(MAX_TEXT + 1);
    expect(text.endsWith("…")).toBe(true);
  });
});

describe("changedFields", () => {
  it("lists only the fields that really changed", () => {
    expect(
      changedFields(
        { totalFee: 1200000, hostel: "both", naacGrade: null },
        { totalFee: 1400000, hostel: "both", naacGrade: "" },
      ),
    ).toEqual({ totalFee: { from: 1200000, to: 1400000 } });
  });

  it("compares a date by its day and a list by its items", () => {
    expect(
      changedFields(
        {
          lastVerifiedOn: new Date("2026-09-25T00:00:00Z"),
          approvals: ["UGC", "AICTE"],
        },
        {
          lastVerifiedOn: new Date("2026-09-25T00:00:00Z"),
          approvals: ["UGC"],
        },
      ),
    ).toEqual({ approvals: { from: ["UGC", "AICTE"], to: ["UGC"] } });
  });

  it("treats everything as new when there was nothing before", () => {
    expect(changedFields(null, { name: "KIIT", shortName: "" })).toEqual({
      name: { from: null, to: "KIIT" },
    });
  });

  it("never copies a password or token in", () => {
    expect(
      changedFields(
        { passwordHash: "a", password: "b", token: "c" },
        { passwordHash: "x", password: "y", token: "z" },
      ),
    ).toEqual({});
  });

  it("leaves out a student's details when asked to", () => {
    expect(
      changedFields(
        { name: "Asha", phone: "919800000000", status: "new" },
        { name: "Asha K", phone: "919811111111", status: "contacted" },
        { omit: PERSONAL_FIELDS },
      ),
    ).toEqual({ status: { from: "new", to: "contacted" } });
  });

  it("says a hidden field changed without showing its value", () => {
    expect(
      changedFields(
        { googleAdsLabel: "old" },
        { googleAdsLabel: "new" },
        { hidden: ["googleAdsLabel"] },
      ),
    ).toEqual({ googleAdsLabel: { from: "(set)", to: "(changed)" } });
  });
});

describe("describeFields", () => {
  const changes = (...keys: string[]) =>
    Object.fromEntries(keys.map((key) => [key, { from: null, to: 1 }]));

  it("names fields in words", () => {
    expect(describeFields(changes("totalFeeMax", "nirf_rank"))).toBe(
      "total fee max and nirf rank",
    );
  });

  it("names up to three fields, then counts the rest", () => {
    expect(describeFields({})).toBe("nothing");
    expect(describeFields(changes("fee"))).toBe("fee");
    expect(describeFields(changes("fee", "hostel"))).toBe("fee and hostel");
    expect(describeFields(changes("a", "b", "c"))).toBe("a, b and c");
    expect(describeFields(changes("a", "b", "c", "d", "e"))).toBe(
      "a, b, c and 2 more",
    );
  });
});
