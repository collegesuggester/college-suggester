import { describe, expect, it } from "vitest";

import {
  archiveRedirectOptions,
  citySlugFor,
  isCatalogueRedirectTarget,
  universityPath,
} from "./university-paths";

describe("universityPath", () => {
  it("is the page's address without a language prefix", () => {
    expect(universityPath("kiit-bhubaneswar")).toBe(
      "/universities/kiit-bhubaneswar",
    );
  });
});

describe("citySlugFor", () => {
  it("uses the plain name when no other state has that city", () => {
    expect(
      citySlugFor("Bhubaneswar", "odisha", { takenByAnotherState: false }),
    ).toBe("bhubaneswar");
  });

  it("adds the state when another state already has a city of that name", () => {
    expect(
      citySlugFor("Aurangabad", "bihar", { takenByAnotherState: true }),
    ).toBe("aurangabad-bihar");
  });
});

describe("archiveRedirectOptions", () => {
  const options = archiveRedirectOptions({
    citySlug: "bhubaneswar",
    cityName: "Bhubaneswar",
    stateSlug: "odisha",
    stateName: "Odisha",
  });

  it("offers the city first, then the state, then everything", () => {
    expect(options.map((option) => option.path)).toEqual([
      "/universities/city/bhubaneswar",
      "/universities/state/odisha",
      "/universities",
    ]);
  });

  it("names each option in words", () => {
    expect(options[0]?.label).toBe("Colleges in Bhubaneswar");
  });

  it("only offers targets the redirect check accepts", () => {
    for (const option of options) {
      expect(isCatalogueRedirectTarget(option.path)).toBe(true);
    }
  });
});

describe("isCatalogueRedirectTarget", () => {
  it.each([
    "/universities",
    "/universities/kiit-bhubaneswar",
    "/universities/state/odisha",
    "/universities/city/aurangabad-bihar",
  ])("accepts %s", (path) => {
    expect(isCatalogueRedirectTarget(path)).toBe(true);
  });

  it.each([
    "https://example.com",
    "//example.com",
    "/universities/../admin",
    "/admin",
    "/universities/state/",
    "/universities/KIIT",
    "/universities/kiit bhubaneswar",
    "/universities/state/odisha/extra",
    "",
  ])("refuses %s", (path) => {
    expect(isCatalogueRedirectTarget(path)).toBe(false);
  });
});
