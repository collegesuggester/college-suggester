import { describe, expect, it } from "vitest";

import {
  academicsLine,
  NO_ACADEMICS,
  parseAcademics,
  readAcademics,
} from "./academics";

const YEAR = 2026;

describe("parseAcademics", () => {
  it("takes everything a student fills in", () => {
    expect(
      parseAcademics(
        {
          classQualification: "class-12-passed",
          class10Percentage: "82.5",
          percentage: "78%",
          class12Stream: "pcm",
          class12Board: "cbse",
          passingYear: "2026",
          entranceExam: " JEE Main ",
          entranceRank: "45,210",
        },
        YEAR,
      ),
    ).toEqual({
      ok: true,
      values: {
        classQualification: "class-12-passed",
        class10Percentage: 82.5,
        percentage: 78,
        class12Stream: "pcm",
        class12Board: "cbse",
        passingYear: 2026,
        entranceExam: "JEE Main",
        entranceRank: 45_210,
      },
    });
  });

  it("lets every field stay empty", () => {
    expect(parseAcademics({}, YEAR)).toEqual({
      ok: true,
      values: NO_ACADEMICS,
    });
  });

  it("refuses marks over 100 and odd numbers", () => {
    const result = parseAcademics(
      { class10Percentage: "101", percentage: "seventy" },
      YEAR,
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        class10Percentage: "error_percentage",
        percentage: "error_percentage",
      },
    });
  });

  it("keeps the passing year sensible", () => {
    for (const passingYear of ["26", "1990", "2030", "20x6"]) {
      expect(parseAcademics({ passingYear }, YEAR)).toMatchObject({
        ok: false,
        errors: { passingYear: "error_year" },
      });
    }
    expect(parseAcademics({ passingYear: "2029" }, YEAR).ok).toBe(true);
  });

  it("needs the exam for a rank, and a real rank", () => {
    expect(parseAcademics({ entranceRank: "4500" }, YEAR)).toEqual({
      ok: false,
      errors: { entranceExam: "error_exam" },
    });
    for (const entranceRank of ["0", "-3", "12.5", "99999999"]) {
      expect(
        parseAcademics({ entranceExam: "NEET", entranceRank }, YEAR),
      ).toMatchObject({ ok: false, errors: { entranceRank: "error_rank" } });
    }
  });

  it("only takes choices from the lists", () => {
    expect(
      parseAcademics(
        { classQualification: "phd", class12Stream: "x", class12Board: "y" },
        YEAR,
      ),
    ).toEqual({
      ok: false,
      errors: {
        classQualification: "error_choice",
        class12Stream: "error_choice",
        class12Board: "error_choice",
      },
    });
  });
});

describe("for the staff", () => {
  it("sums the details up in one line", () => {
    expect(
      academicsLine({
        classQualification: "class-12",
        class10Percentage: 82.5,
        percentage: 78,
        class12Stream: "pcm",
        class12Board: "cbse",
        passingYear: 2026,
        entranceExam: "JEE Main",
        entranceRank: 45_210,
      }),
    ).toBe(
      "10th 82.5% · 12th 78% · Science (PCM), CBSE, 2026 · JEE Main rank 45,210",
    );
    expect(academicsLine(NO_ACADEMICS)).toBe("");
  });

  it("reads stored values, ignoring anything unexpected", () => {
    expect(
      readAcademics({
        classQualification: "nonsense",
        class10Percentage: { toString: () => "82.50" },
        percentage: null,
        class12Stream: "commerce",
        class12Board: "old",
        passingYear: 2025,
        entranceExam: null,
        entranceRank: null,
      }),
    ).toEqual({
      ...NO_ACADEMICS,
      class10Percentage: 82.5,
      class12Stream: "commerce",
      passingYear: 2025,
    });
  });
});
