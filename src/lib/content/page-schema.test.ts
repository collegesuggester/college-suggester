import { describe, expect, it } from "vitest";

import { pageLiveBlocker, parsePage, plainText } from "./page-schema";

describe("parsePage", () => {
  it("takes a title and text, and treats blank Google fields as none", () => {
    const result = parsePage({
      title: " Terms & Conditions ",
      body: "<p>Hello</p>",
      seoTitle: "",
      seoDescription: "  ",
    });
    expect(result).toEqual({
      ok: true,
      values: {
        title: "Terms & Conditions",
        body: "<p>Hello</p>",
        seoTitle: null,
        seoDescription: null,
      },
    });
  });

  it("needs a title and keeps the fields within their limits", () => {
    const result = parsePage({
      title: "",
      body: "x".repeat(60_001),
      seoTitle: "t".repeat(71),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.title).toMatch(/page title/);
      expect(result.errors.body).toMatch(/too long/);
      expect(result.errors.seoTitle).toMatch(/70/);
    }
  });
});

describe("pageLiveBlocker", () => {
  it("refuses an empty page, or one that is only markup", () => {
    expect(pageLiveBlocker("")).toMatch(/Write the page text/);
    expect(pageLiveBlocker("<p>&nbsp;</p><br>")).toMatch(/Write the page text/);
  });

  it("allows a page with words on it", () => {
    expect(
      pageLiveBlocker(
        "<p>These terms explain how College Suggester works.</p>",
      ),
    ).toBeNull();
  });
});

describe("plainText", () => {
  it("strips tags and collapses spacing", () => {
    expect(plainText("<h2>Title</h2>\n<p>Some   text</p>")).toBe(
      "Title Some text",
    );
  });
});
