import { describe, expect, it } from "vitest";

import { languageAlternates, localizedPath } from "./alternates";

describe("localizedPath", () => {
  it("gives English (default) paths no prefix", () => {
    expect(localizedPath("en", "/")).toBe("/");
    expect(localizedPath("en", "/universities")).toBe("/universities");
  });

  it("prefixes other languages", () => {
    expect(localizedPath("hi", "/")).toBe("/hi");
    expect(localizedPath("or", "/universities/kiit-bhubaneswar")).toBe(
      "/or/universities/kiit-bhubaneswar",
    );
  });
});

describe("languageAlternates", () => {
  it("lists every language plus x-default for the home page", () => {
    expect(languageAlternates("/")).toEqual({
      en: "/",
      hi: "/hi",
      bn: "/bn",
      or: "/or",
      "x-default": "/",
    });
  });

  it("lists every language plus x-default for an inner page", () => {
    expect(languageAlternates("/compare")).toEqual({
      en: "/compare",
      hi: "/hi/compare",
      bn: "/bn/compare",
      or: "/or/compare",
      "x-default": "/compare",
    });
  });
});
