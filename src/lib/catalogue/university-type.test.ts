import { describe, expect, it } from "vitest";

import { UniversityType } from "@/generated/prisma/enums";

import {
  UNIVERSITY_TYPE_BY_LABEL,
  universityTypeFromLabel,
} from "./university-type";

describe("university type labels", () => {
  it("maps every template label to exactly one database value, covering all of them", () => {
    const mapped = Object.values(UNIVERSITY_TYPE_BY_LABEL).sort();
    expect(mapped).toEqual(Object.values(UniversityType).sort());
  });

  it("converts a template label", () => {
    expect(universityTypeFromLabel("Deemed-to-be University")).toBe("deemed");
    expect(universityTypeFromLabel("  Private University ")).toBe("private");
  });

  it("rejects unknown labels instead of guessing", () => {
    expect(() => universityTypeFromLabel("Some College")).toThrow(
      /Unknown university type/,
    );
  });
});
