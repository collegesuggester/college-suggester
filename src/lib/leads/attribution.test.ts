import { describe, expect, it } from "vitest";

import {
  attributionFromSearchParams,
  inferSourceChannel,
  readAttribution,
} from "./attribution";

describe("inferSourceChannel", () => {
  it("trusts a Google click id above everything else", () => {
    expect(
      inferSourceChannel({
        gclid: "abc123",
        utmSource: "instagram",
        referrer: "https://facebook.com/",
      }),
    ).toBe("google");
  });

  it("trusts a Meta click id next", () => {
    expect(
      inferSourceChannel({ fbclid: "xyz", referrer: "https://google.com/" }),
    ).toBe("facebook");
  });

  it.each([
    ["google", "google"],
    ["Google Ads", "google"],
    ["adwords", "google"],
    ["instagram", "instagram"],
    ["IG", "instagram"],
    ["facebook", "facebook"],
    ["fb", "facebook"],
    ["meta", "facebook"],
    ["youtube", "youtube"],
  ])("reads utm_source=%s as %s", (source, expected) => {
    expect(inferSourceChannel({ utmSource: source })).toBe(expected);
  });

  it("records an unfamiliar campaign as 'other', never as direct", () => {
    expect(inferSourceChannel({ utmSource: "college-fair-flyer" })).toBe(
      "other",
    );
  });

  it.each([
    ["https://www.google.com/search?q=colleges", "organic"],
    ["https://duckduckgo.com/", "organic"],
    ["https://m.facebook.com/", "facebook"],
    ["https://www.instagram.com/", "instagram"],
    ["https://www.youtube.com/watch?v=1", "youtube"],
  ])("reads a visit from %s as %s", (referrer, expected) => {
    expect(inferSourceChannel({ referrer })).toBe(expected);
  });

  it("calls any other website a referral", () => {
    expect(
      inferSourceChannel({ referrer: "https://someblog.in/colleges" }),
    ).toBe("referral");
  });

  it("says direct when nothing points anywhere, rather than guessing", () => {
    expect(inferSourceChannel({})).toBe("direct");
    expect(inferSourceChannel({ referrer: "not-a-url" })).toBe("direct");
  });
});

describe("readAttribution", () => {
  it("keeps every marketing parameter", () => {
    expect(
      readAttribution({
        utmSource: "instagram",
        utmMedium: "cpc",
        utmCampaign: "btech-2026",
        utmTerm: "btech cse",
        utmContent: "carousel-2",
        fbclid: "fb-1",
        referrer: "https://instagram.com/",
      }),
    ).toEqual({
      utmSource: "instagram",
      utmMedium: "cpc",
      utmCampaign: "btech-2026",
      utmTerm: "btech cse",
      utmContent: "carousel-2",
      gclid: null,
      fbclid: "fb-1",
      referrer: "https://instagram.com/",
      sourceChannel: "facebook",
    });
  });

  it("keeps the first value when a parameter is repeated", () => {
    expect(
      readAttribution({ utmSource: ["google", "instagram"] }).utmSource,
    ).toBe("google");
  });

  it("treats blank values as missing", () => {
    expect(readAttribution({ utmSource: "   ", referrer: "" })).toMatchObject({
      utmSource: null,
      referrer: null,
      sourceChannel: "direct",
    });
  });

  it("caps a very long parameter instead of storing it whole", () => {
    expect(
      readAttribution({ utmCampaign: "x".repeat(500) }).utmCampaign,
    ).toHaveLength(200);
  });
});

describe("attributionFromSearchParams", () => {
  it("reads the parameters as they appear in a URL", () => {
    expect(
      attributionFromSearchParams(
        { utm_source: "google", utm_medium: "cpc", gclid: "g-1" },
        "https://www.google.com/",
      ),
    ).toMatchObject({
      utmSource: "google",
      utmMedium: "cpc",
      gclid: "g-1",
      sourceChannel: "google",
    });
  });
});
