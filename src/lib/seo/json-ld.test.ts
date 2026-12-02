import { describe, expect, it } from "vitest";

import {
  articleLd,
  breadcrumbLd,
  faqLd,
  jsonLdString,
  organizationLd,
  universityLd,
  websiteLd,
} from "./json-ld";

describe("organizationLd", () => {
  it("leaves out whatever is not filled in", () => {
    const ld = organizationLd({
      name: "College Suggester",
      url: "https://example.in",
      phone: null,
      email: null,
      address: null,
    });
    expect(ld).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "College Suggester",
      url: "https://example.in",
    });
  });

  it("writes the phone number with its country code", () => {
    const ld = organizationLd({
      name: "X",
      url: "https://example.in",
      phone: "919876543210",
      email: "hi@example.in",
      address: "Bhubaneswar",
    });
    expect(ld.telephone).toBe("+919876543210");
    expect(ld.email).toBe("hi@example.in");
  });

  it("carries the logo and the other ways the name is written", () => {
    const ld = organizationLd({
      name: "College Suggester",
      url: "https://example.in",
      phone: null,
      email: null,
      address: null,
      logoUrl: "https://example.in/brand/logo.png",
      alternateNames: ["CollegeSuggester", "example.in"],
    });
    expect(ld.logo).toBe("https://example.in/brand/logo.png");
    expect(ld.alternateName).toEqual(["CollegeSuggester", "example.in"]);
  });
});

describe("websiteLd", () => {
  it("names the site, with its alternate names when given", () => {
    expect(
      websiteLd({
        name: "College Suggester",
        url: "https://example.in",
        alternateNames: ["CollegeSuggester"],
      }),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "College Suggester",
      alternateName: ["CollegeSuggester"],
      url: "https://example.in",
    });
    expect(
      websiteLd({ name: "College Suggester", url: "https://example.in" }),
    ).not.toHaveProperty("alternateName");
  });
});

describe("universityLd", () => {
  it("describes the college with its place and the official website", () => {
    const ld = universityLd({
      name: "KIIT",
      url: "https://example.in/universities/kiit",
      websiteUrl: "https://kiit.ac.in",
      city: "Bhubaneswar",
      state: "Odisha",
      address: null,
      description: null,
      logoUrl: null,
      foundingYear: 1992,
    });
    expect(ld["@type"]).toBe("CollegeOrUniversity");
    expect(ld.sameAs).toEqual(["https://kiit.ac.in"]);
    expect(ld.foundingDate).toBe("1992");
    expect(ld.description).toBeUndefined();
    expect(ld.address).toEqual({
      "@type": "PostalAddress",
      addressLocality: "Bhubaneswar",
      addressRegion: "Odisha",
      addressCountry: "IN",
    });
  });
});

describe("breadcrumbLd and faqLd", () => {
  it("numbers the trail from 1", () => {
    const ld = breadcrumbLd([
      { name: "Home", url: "https://example.in/" },
      { name: "Universities", url: "https://example.in/universities" },
    ]);
    expect(
      (ld.itemListElement as { position: number }[]).map((i) => i.position),
    ).toEqual([1, 2]);
  });

  it("has no FAQ block when there are no questions", () => {
    expect(faqLd([])).toBeNull();
    expect(faqLd([{ question: "Q?", answer: "A." }])?.["@type"]).toBe(
      "FAQPage",
    );
  });
});

describe("jsonLdString", () => {
  it("can never close the script tag it sits in", () => {
    const text = jsonLdString({ name: "</script><script>alert(1)</script>" });
    expect(text).not.toContain("</script>");
    expect(text).toContain("\\u003c/script>");
    expect(JSON.parse(text).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("articleLd", () => {
  it("describes an article, without an image it doesn't have", () => {
    const ld = articleLd({
      headline: "KIIT fees 2026",
      url: "https://x.test/blog/kiit-fees",
      description: "What it costs.",
      imageUrl: null,
      datePublished: new Date("2026-10-01T05:00:00Z"),
      dateModified: new Date("2026-10-02T05:00:00Z"),
      authorName: "College Suggester team",
      publisherName: "College Suggester",
    });
    expect(ld).toMatchObject({
      "@type": "Article",
      headline: "KIIT fees 2026",
      datePublished: "2026-10-01T05:00:00.000Z",
    });
    expect(ld).not.toHaveProperty("image");
  });
});
