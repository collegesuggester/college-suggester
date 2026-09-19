import { describe, expect, it } from "vitest";

import en from "../../../messages/en.json";

import {
  DATE_EVENT_LABELS,
  DATE_EVENTS,
  moveInOrder,
  parseFaq,
  parseImportantDate,
  parseScholarship,
} from "./university-extras-schema";

describe("DATE_EVENT_LABELS", () => {
  it("uses the words students see on the website", () => {
    const publicLabels = en.Catalogue.dateEvent as Record<string, string>;
    for (const event of DATE_EVENTS) {
      expect(DATE_EVENT_LABELS[event]).toBe(
        publicLabels[event.replaceAll("_", "-")],
      );
    }
  });
});

describe("parseImportantDate", () => {
  const minimal = { event: "application_last_date", date: "2027-04-30" };

  it("needs only what happens and when", () => {
    const result = parseImportantDate(minimal);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values.isTentative).toBe(false);
      expect(result.values.universityCourseId).toBeNull();
      expect(result.values.notes).toBeNull();
    }
  });

  it("says what's missing", () => {
    const result = parseImportantDate({ event: "", date: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.event).toBe("Choose what happens on this date.");
      expect(result.errors.date).toBe("Choose the date.");
    }
  });

  it("reads a ticked 'tentative' box and a course", () => {
    const result = parseImportantDate({
      ...minimal,
      isTentative: "on",
      universityCourseId: "01936f7a-2b3c-7d4e-8f90-123456789abc",
    });
    expect(result.ok && result.values.isTentative).toBe(true);
    expect(result.ok && result.values.universityCourseId).toBe(
      "01936f7a-2b3c-7d4e-8f90-123456789abc",
    );
  });

  it("refuses a course that isn't one from the list", () => {
    const result = parseImportantDate({ ...minimal, universityCourseId: "x" });
    expect(!result.ok && result.errors.universityCourseId).toMatch(/list/);
  });

  it("adds https:// to a source typed without it", () => {
    const result = parseImportantDate({
      ...minimal,
      sourceUrl: "kiit.ac.in/admissions",
    });
    expect(result.ok && result.values.sourceUrl).toBe(
      "https://kiit.ac.in/admissions",
    );
  });
});

describe("parseScholarship", () => {
  const minimal = {
    name: "Merit scholarship",
    criteria: "90% or more in class 12",
    benefit: "50% off tuition in the first year",
  };

  it("needs a name, who can get it, and what it gives", () => {
    expect(parseScholarship(minimal).ok).toBe(true);

    const result = parseScholarship({ name: " ", criteria: "", benefit: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBe("Name is required.");
      expect(result.errors.criteria).toBe("Who can get it is required.");
      expect(result.errors.benefit).toBe("What it gives is required.");
    }
  });

  it("caps long text", () => {
    const result = parseScholarship({ ...minimal, name: "a".repeat(151) });
    expect(!result.ok && result.errors.name).toMatch(/at most 150/);
  });
});

describe("parseFaq", () => {
  it("needs a question and an answer", () => {
    expect(
      parseFaq({ question: "Is there a hostel?", answer: "Yes." }).ok,
    ).toBe(true);
    const result = parseFaq({ question: "", answer: "" });
    expect(!result.ok && result.errors.question).toBe("Question is required.");
    expect(!result.ok && result.errors.answer).toBe("Answer is required.");
  });
});

describe("moveInOrder", () => {
  const ids = ["a", "b", "c"];

  it("moves an item up or down one place", () => {
    expect(moveInOrder(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("leaves the order alone at the edges", () => {
    expect(moveInOrder(ids, "a", "up")).toEqual(ids);
    expect(moveInOrder(ids, "c", "down")).toEqual(ids);
  });

  it("ignores an id that isn't in the list", () => {
    expect(moveInOrder(ids, "z", "up")).toEqual(ids);
  });

  it("never changes the list it was given", () => {
    moveInOrder(ids, "b", "up");
    expect(ids).toEqual(["a", "b", "c"]);
  });
});
