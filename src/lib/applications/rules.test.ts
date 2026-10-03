import { describe, expect, it } from "vitest";

import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUSES,
  applicationHistoryNote,
  isApplicationStatus,
  parseApplication,
} from "./rules";

const UNIVERSITY = "0192f4c1-1111-7aaa-8bbb-123456789abc";

describe("parseApplication", () => {
  it("takes a university, a course, a status and a note for the student", () => {
    expect(
      parseApplication({
        universityId: UNIVERSITY,
        courseText: "  B.Tech CSE ",
        status: "applied",
        note: "Interview on 12 Oct",
      }),
    ).toEqual({
      ok: true,
      values: {
        universityId: UNIVERSITY,
        courseText: "B.Tech CSE",
        status: "applied",
        note: "Interview on 12 Oct",
      },
    });
  });

  it("treats empty course and note as not given", () => {
    const parsed = parseApplication({
      universityId: UNIVERSITY,
      courseText: "",
      status: "shortlisted",
      note: "   ",
    });
    expect(parsed.ok && parsed.values).toMatchObject({
      courseText: null,
      note: null,
    });
  });

  it("says which part is wrong", () => {
    expect(
      parseApplication({ universityId: "kiit", status: "applied" }),
    ).toEqual({ ok: false, error: "university" });
    expect(
      parseApplication({ universityId: UNIVERSITY, status: "enrolled" }),
    ).toEqual({ ok: false, error: "status" });
    expect(
      parseApplication({
        universityId: UNIVERSITY,
        status: "applied",
        note: "x".repeat(501),
      }),
    ).toEqual({ ok: false, error: "tooLong" });
  });
});

describe("statuses", () => {
  it("has a panel label for every status, and knows its own", () => {
    for (const status of APPLICATION_STATUSES) {
      expect(APPLICATION_STATUS_LABELS[status]).toBeTruthy();
      expect(isApplicationStatus(status)).toBe(true);
    }
    expect(isApplicationStatus("enrolled")).toBe(false);
  });
});

describe("applicationHistoryNote", () => {
  it("reads well in the lead's history", () => {
    expect(applicationHistoryNote("KIIT", "B.Tech CSE", "applied", true)).toBe(
      "Application added: KIIT, B.Tech CSE: Applied",
    );
    expect(applicationHistoryNote("KIIT", null, "admitted", false)).toBe(
      "Application updated: KIIT: Admitted",
    );
  });
});
