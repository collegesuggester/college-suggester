import { describe, expect, it } from "vitest";

import {
  courseAddress,
  courseArchiveRedirectOptions,
  isCourseRedirectTarget,
  pageStatus,
  parseCategory,
  parseCourse,
  slugFor,
} from "./course-catalogue-schema";

const minimal = {
  name: "B.Tech - Robotics",
  categorySlug: "engineering",
  level: "ug",
};

function valuesFor(overrides: Record<string, unknown> = {}, isNew = true) {
  const result = parseCourse({ ...minimal, ...overrides }, isNew);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.values;
}

function errorsFor(overrides: Record<string, unknown>, isNew = true) {
  const result = parseCourse({ ...minimal, ...overrides }, isNew);
  if (result.ok) throw new Error("expected errors");
  return result.errors as Record<string, string>;
}

describe("parseCourse", () => {
  it("needs only a name, a field and a level", () => {
    const values = valuesFor();
    expect(values.name).toBe("B.Tech - Robotics");
    expect(values.slug).toBeNull();
    expect(values.overview).toBeNull();
    expect(values.typicalDurationYears).toBeNull();
  });

  it.each([
    ["name", "", "Name is required."],
    ["categorySlug", "", "Choose the field this course belongs to."],
    ["level", "", "Choose the level."],
  ])("says what's missing when %s is empty", (field, value, message) => {
    expect(errorsFor({ [field]: value })[field]).toBe(message);
  });

  it("reads the typed web address as a clean slug", () => {
    expect(valuesFor({ slug: "BTech Robotics!" }).slug).toBe("btech-robotics");
  });

  it("refuses a web address with nothing usable in it", () => {
    expect(errorsFor({ slug: "रोबोटिक्स" }).slug).toMatch(/English letters/);
  });

  it("reads durations in half years", () => {
    expect(
      valuesFor({ typicalDurationYears: "1.5" }).typicalDurationYears,
    ).toBe(1.5);
    expect(
      errorsFor({ typicalDurationYears: "3.3" }).typicalDurationYears,
    ).toMatch(/half years/);
    expect(
      errorsFor({ typicalDurationYears: "0" }).typicalDurationYears,
    ).toMatch(/more than 0/);
    expect(
      errorsFor({ typicalDurationYears: "11" }).typicalDurationYears,
    ).toMatch(/more than 10/);
    expect(
      errorsFor({ typicalDurationYears: "four" }).typicalDurationYears,
    ).toMatch(/must be a number/);
  });

  it("caps the text students read and the Google snippet", () => {
    expect(
      errorsFor({ shortDescription: "a".repeat(201) }).shortDescription,
    ).toMatch(/at most 200/);
    expect(errorsFor({ seoTitle: "a".repeat(71) }).seoTitle).toMatch(
      /at most 70/,
    );
    expect(
      errorsFor({ seoDescription: "a".repeat(171) }).seoDescription,
    ).toMatch(/at most 170/);
  });

  it("keeps blank text as nothing, so the page leaves the section out", () => {
    const values = valuesFor({ overview: "   ", careerScope: "" });
    expect(values.overview).toBeNull();
    expect(values.careerScope).toBeNull();
  });

  it("doesn't take a web address when editing: it never changes", () => {
    const values = valuesFor({ slug: "new-slug" }, false);
    expect(values.slug).toBeUndefined();
  });
});

describe("parseCategory", () => {
  it("needs a name; the address may be left to be made from it", () => {
    const result = parseCategory({ name: "Hotel Management", slug: "" });
    expect(result.ok && result.values).toEqual({
      name: "Hotel Management",
      slug: null,
    });
  });

  it("says a name is missing", () => {
    const result = parseCategory({ name: " " });
    expect(!result.ok && result.errors.name).toBe("Name is required.");
  });
});

describe("slugFor", () => {
  it("prefers the typed address, else makes one from the name", () => {
    expect(slugFor("custom", "Anything")).toBe("custom");
    expect(slugFor(null, "B.Tech - Robotics & AI")).toBe(
      "btech-robotics-and-ai",
    );
  });
});

describe("archiving", () => {
  const options = courseArchiveRedirectOptions({
    slug: "engineering",
    name: "Engineering",
    hasOtherCourses: true,
  });

  it("offers the field first, then the whole list", () => {
    expect(options.map((option) => option.path)).toEqual([
      "/courses/engineering",
      "/courses",
    ]);
    expect(options[0]?.label).toBe("Courses in Engineering");
  });

  it("puts the whole list first when it was the field's last course", () => {
    const last = courseArchiveRedirectOptions({
      slug: "law",
      name: "Law",
      hasOtherCourses: false,
    });
    expect(last.map((option) => option.path)).toEqual([
      "/courses",
      "/courses/law",
    ]);
  });

  it("only offers targets the redirect check accepts", () => {
    for (const option of options)
      expect(isCourseRedirectTarget(option.path)).toBe(true);
  });

  it.each([
    "https://example.com",
    "//example.com",
    "/courses/../admin",
    "/admin",
    "/courses/",
    "/courses/A",
    "/universities",
    "/courses/a/b",
    "",
  ])("refuses %s as a target", (path) => {
    expect(isCourseRedirectTarget(path)).toBe(false);
  });

  it("addresses a course under its field", () => {
    expect(courseAddress("engineering", "btech-cse")).toBe(
      "/courses/engineering/btech-cse",
    );
  });
});

describe("pageStatus", () => {
  const live = {
    visible: true,
    archived: false,
    collegeCount: 2,
    hasDescription: false,
  };

  it("has a page when a live college offers it", () => {
    expect(pageStatus(live)).toEqual({ live: true, note: "Has a page." });
  });

  it("has a page when it has an overview, even with no college yet", () => {
    expect(
      pageStatus({ ...live, collegeCount: 0, hasDescription: true }).live,
    ).toBe(true);
  });

  it("explains why an empty course has no page", () => {
    const status = pageStatus({ ...live, collegeCount: 0 });
    expect(status.live).toBe(false);
    expect(status.note).toMatch(/add an overview/);
  });

  it("says hidden and archived courses have none", () => {
    expect(pageStatus({ ...live, visible: false }).note).toBe(
      "Hidden: no page.",
    );
    expect(pageStatus({ ...live, archived: true }).note).toMatch(/redirects/);
  });
});
