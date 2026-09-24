import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  findExistingName,
  nameKey,
  topUniversityProblems,
  type TopUniversityList,
} from "./top-universities";
import { UNIVERSITY_TYPE_BY_LABEL } from "./university-type";

function readJson<T>(file: string): T {
  return JSON.parse(
    readFileSync(path.resolve(process.cwd(), "data", file), "utf8"),
  ) as T;
}

const list = readJson<TopUniversityList>("top-universities.json");
const catalogue = readJson<{
  statesAndUts: { name: string }[];
  entranceExams: { slug: string }[];
}>("catalogue.json");

const known = {
  examSlugs: catalogue.entranceExams.map((exam) => exam.slug),
  stateNames: catalogue.statesAndUts.map((state) => state.name),
  typeLabels: Object.keys(UNIVERSITY_TYPE_BY_LABEL),
};

describe("the client's Top-20 file", () => {
  it("has no problems", () => {
    expect(topUniversityProblems(list, known)).toEqual([]);
  });

  it("lists 19 of the 20 (plus the SRM Delhi-NCR campus) — BMS is held back until the client says which one", () => {
    expect(list.universities).toHaveLength(20);
    expect(list.universities.some((u) => u.order === 19)).toBe(false);
  });
});

describe("topUniversityProblems", () => {
  const base = list.universities[0]!;
  const check = (overrides: Record<string, unknown>) =>
    topUniversityProblems(
      { course: "btech-cse", universities: [{ ...base, ...overrides }] },
      known,
    );

  it("catches a mistyped exam, a backwards fee and a bad star level", () => {
    expect(check({ exams: ["bitsatt"] })[0]).toMatch(/unknown entrance exam/);
    expect(check({ feeMin: 2500000, feeMax: 2200000 })[0]).toMatch(/below/);
    expect(check({ placementLevel: 6 })[0]).toMatch(/1 to 5/);
    expect(check({ feeMax: 3000000, feeIsStartingFrom: true })[0]).toMatch(
      /starting from/,
    );
  });
});

describe("matching an existing university", () => {
  it("ignores case and curly quotes", () => {
    expect(nameKey("Siksha ‘O’ Anusandhan")).toBe(
      nameKey("siksha 'o' anusandhan"),
    );
  });

  it("finds the name the catalogue already uses, so nothing is duplicated", () => {
    const kiit = list.universities.find((u) => u.shortName === "KIIT")!;
    expect(
      findExistingName(kiit, ["Adamas University", "KIIT Deemed University"]),
    ).toBe("KIIT Deemed University");
    expect(findExistingName(kiit, ["Adamas University"])).toBeUndefined();
  });
});
