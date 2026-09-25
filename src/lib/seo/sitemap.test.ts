import { describe, expect, it } from "vitest";

import { buildSitemap, type SitemapInput } from "./sitemap";

const input: SitemapInput = {
  baseUrl: "https://example.in/",
  staticPaths: ["/", "/universities"],
  contentSlugs: ["about"],
  universities: [
    { slug: "kiit-bhubaneswar", updatedAt: new Date("2026-09-01T00:00:00Z") },
  ],
  states: ["odisha"],
  cities: ["bhubaneswar"],
  coursePaths: ["/courses/engineering/btech-cse"],
  landingSlugs: ["btech-admission-2026"],
};

describe("buildSitemap", () => {
  const entries = buildSitemap(input);
  const urls = entries.map((entry) => entry.url);

  it("lists every page once per language, English without a prefix", () => {
    expect(urls).toContain("https://example.in/");
    expect(urls).toContain("https://example.in/hi");
    expect(urls).toContain("https://example.in/bn/universities");
    expect(urls).toContain(
      "https://example.in/or/universities/kiit-bhubaneswar",
    );
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("points each page at its translations, with a default", () => {
    const home = entries.find((entry) => entry.url === "https://example.in/hi");
    expect(home?.alternates.languages).toMatchObject({
      en: "https://example.in/",
      hi: "https://example.in/hi",
      "x-default": "https://example.in/",
    });
  });

  it("includes every kind of page it was given", () => {
    for (const path of [
      "/about",
      "/universities/state/odisha",
      "/universities/city/bhubaneswar",
      "/courses/engineering/btech-cse",
      "/btech-admission-2026",
    ]) {
      expect(urls).toContain(`https://example.in${path}`);
    }
  });

  it("carries a university's last change", () => {
    const uni = entries.find(
      (entry) =>
        entry.url === "https://example.in/universities/kiit-bhubaneswar",
    );
    expect(uni?.lastModified).toEqual(new Date("2026-09-01T00:00:00Z"));
  });
});
