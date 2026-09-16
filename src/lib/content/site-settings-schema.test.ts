import { describe, expect, it } from "vitest";

import {
  DEFAULT_MATCH_THRESHOLDS,
  NO_CONTACT_DETAILS,
  parseAdmissionYear,
  parseContactDetails,
  parseMatchThresholds,
} from "./site-settings-schema";

describe("parseContactDetails", () => {
  it("reads the details the client has filled in", () => {
    expect(
      parseContactDetails({
        phone: "9876543210",
        whatsapp: "9876543211",
        email: "hello@example.in",
        address: "Bhubaneswar, Odisha",
      }),
    ).toEqual({
      phone: "9876543210",
      whatsapp: "9876543211",
      email: "hello@example.in",
      address: "Bhubaneswar, Odisha",
    });
  });

  it("treats a field left blank in the admin form as not set", () => {
    expect(parseContactDetails({ phone: "   ", whatsapp: "" })).toEqual(
      NO_CONTACT_DETAILS,
    );
  });

  it("trims stray spaces around a pasted number", () => {
    expect(parseContactDetails({ phone: " 9876543210 " }).phone).toBe(
      "9876543210",
    );
  });

  it("starts empty, matching the seeded setting", () => {
    expect(
      parseContactDetails({
        phone: null,
        whatsapp: null,
        email: null,
        address: null,
      }),
    ).toEqual(NO_CONTACT_DETAILS);
  });

  it.each([undefined, null, "not an object", 42, [], { phone: 12345 }])(
    "falls back to empty details for %s instead of throwing",
    (value) => {
      expect(parseContactDetails(value)).toEqual(NO_CONTACT_DETAILS);
    },
  );

  it("keeps the fields it can read when only one is wrong", () => {
    expect(parseContactDetails({ phone: "9876543210", email: 42 })).toEqual({
      ...NO_CONTACT_DETAILS,
      phone: "9876543210",
    });
  });
});

describe("parseAdmissionYear", () => {
  it("uses the year the client set", () => {
    expect(parseAdmissionYear(2026, 2030)).toBe(2026);
  });

  it.each([undefined, null, "2026", 1999, 2101, 2026.5])(
    "falls back to the current year for %s",
    (value) => {
      expect(parseAdmissionYear(value, 2026)).toBe(2026);
    },
  );
});

describe("parseMatchThresholds", () => {
  it("reads the client's own margins", () => {
    expect(
      parseMatchThresholds({ goodMarginPercent: 10, budgetOverrunPercent: 30 }),
    ).toEqual({ goodMarginPercent: 10, budgetOverrunPercent: 30 });
  });

  it("uses the agreed defaults when the setting is missing", () => {
    expect(parseMatchThresholds(undefined)).toEqual(DEFAULT_MATCH_THRESHOLDS);
    expect(parseMatchThresholds({})).toEqual(DEFAULT_MATCH_THRESHOLDS);
  });

  it.each([
    { goodMarginPercent: -1 },
    { goodMarginPercent: 80 },
    { budgetOverrunPercent: "lots" },
  ])("falls back for an impossible margin (%o)", (value) => {
    expect(parseMatchThresholds(value)).toEqual(DEFAULT_MATCH_THRESHOLDS);
  });
});
