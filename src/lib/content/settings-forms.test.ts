import { describe, expect, it } from "vitest";

import {
  parseAdmissionYearForm,
  parseContactForm,
  parseStatsForm,
  parseTrackingForm,
  readStats,
  readTracking,
} from "./settings-forms";

describe("parseContactForm", () => {
  it("stores dialable numbers with the country code, and blanks as nothing", () => {
    const result = parseContactForm({
      phone: "98765 43210",
      whatsapp: "+91 91234-56789",
      email: " hello@example.in ",
      address: "",
    });
    expect(result).toEqual({
      ok: true,
      values: {
        phone: "919876543210",
        whatsapp: "919123456789",
        email: "hello@example.in",
        address: null,
      },
    });
  });

  it("accepts an all-blank form: nothing is shown until it is filled in", () => {
    const result = parseContactForm({});
    expect(result).toMatchObject({
      ok: true,
      values: { phone: null, whatsapp: null, email: null, address: null },
    });
  });

  it("refuses a number nobody can dial and a bad email", () => {
    const result = parseContactForm({ phone: "12", email: "nope" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.phone).toMatch(/can dial/);
      expect(result.errors.email).toMatch(/valid email/);
    }
  });
});

describe("parseAdmissionYearForm", () => {
  it("reads a year and refuses nonsense", () => {
    expect(parseAdmissionYearForm({ year: "2027" })).toEqual({
      ok: true,
      value: 2027,
    });
    expect(parseAdmissionYearForm({ year: "abc" }).ok).toBe(false);
    expect(parseAdmissionYearForm({ year: "1999" }).ok).toBe(false);
    expect(parseAdmissionYearForm({ year: "2026.5" }).ok).toBe(false);
  });
});

describe("parseStatsForm", () => {
  it("drops empty rows and keeps the show tick", () => {
    const result = parseStatsForm({
      label1: "students guided",
      value1: "2,000+",
      show1: "on",
      label2: "",
      value2: "",
      label3: "partner colleges",
      value3: "100",
    });
    expect(result).toEqual({
      ok: true,
      stats: [
        { label: "students guided", value: "2,000+", show: true },
        { label: "partner colleges", value: "100", show: false },
      ],
    });
  });

  it("refuses a number without words and words without a number", () => {
    const result = parseStatsForm({ label1: "students", value2: "50" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.value1).toMatch(/number/);
      expect(result.errors.label2).toMatch(/words/);
    }
  });
});

describe("parseTrackingForm", () => {
  it("accepts the four kinds of ID in their usual shape", () => {
    const result = parseTrackingForm({
      gtmId: "GTM-ABC1234",
      ga4Id: "G-ABC123XYZ4",
      pixelId: "123456789012345",
      adsId: "AW-123456789",
      adsLabel: "AbCd_1234-xyz",
    });
    expect(result.ok).toBe(true);
  });

  it("refuses an ID that could carry script text", () => {
    for (const bad of [
      { gtmId: "GTM-1'); alert(1);//" },
      { ga4Id: "G-<script>" },
      { pixelId: "12abc" },
      { adsId: "AW-x" },
    ]) {
      expect(parseTrackingForm(bad).ok).toBe(false);
    }
  });

  it("needs the Ads ID when there is a conversion label", () => {
    const result = parseTrackingForm({ adsLabel: "AbCd_1234" });
    expect(result.ok).toBe(false);
  });

  it("reads a stored setting back, treating junk as not set", () => {
    expect(readTracking({ gtmId: "GTM-ABC1234" }).gtmId).toBe("GTM-ABC1234");
    expect(readTracking({ gtmId: "<script>" }).gtmId).toBeNull();
    expect(readTracking("nope").gtmId).toBeNull();
  });
});

describe("readStats", () => {
  it("returns only well-formed rows", () => {
    expect(
      readStats([
        { label: "students", value: "10", show: true },
        { label: "", value: "5" },
        "junk",
      ]),
    ).toEqual([{ label: "students", value: "10", show: true }]);
    expect(readStats(null)).toEqual([]);
  });
});
