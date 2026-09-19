// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";

import readXlsxFile from "read-excel-file/node";
import { describe, expect, it } from "vitest";

import {
  admissionStatusFrom,
  cellText,
  COLUMNS,
  dateText,
  hostelFrom,
  nameKey,
  normaliseHeading,
  SHEETS,
  splitList,
  universityTypeFrom,
  visibilityFrom,
} from "./template";

const TEMPLATE = path.join(
  process.cwd(),
  "docs/templates/College_Suggester_University_Data_Template.xlsx",
);

describe("the real template file", () => {
  it("has every sheet and heading the importer reads", async () => {
    const sheets = await readXlsxFile(readFileSync(TEMPLATE));
    for (const [key, sheetName] of Object.entries(SHEETS)) {
      const sheet = sheets.find((s) => s.sheet === sheetName);
      expect(sheet, sheetName).toBeDefined();
      const headings = (sheet!.data[0] ?? []).map(normaliseHeading);
      for (const heading of Object.values(
        COLUMNS[key as keyof typeof COLUMNS],
      )) {
        expect(headings, `${sheetName}: ${heading}`).toContain(heading);
      }
    }
  });
});

describe("normaliseHeading", () => {
  it("drops the * that marks a required column", () => {
    expect(normaliseHeading("University Name *")).toBe("University Name");
    expect(normaliseHeading("  Short  / Popular Name ")).toBe(
      "Short / Popular Name",
    );
  });
});

describe("dropdown words", () => {
  it("reads the template's own labels, ignoring case and spacing", () => {
    expect(universityTypeFrom("Deemed-to-be University")).toBe("deemed");
    expect(universityTypeFrom("  private   university ")).toBe("private");
    expect(visibilityFrom("Yes - Live")).toBe("live");
    expect(visibilityFrom("No - Hidden")).toBe("hidden");
    expect(hostelFrom("Boys & Girls")).toBe("both");
    expect(admissionStatusFrom("Opening Soon")).toBe("opening_soon");
  });

  it("returns nothing for a word it doesn't know", () => {
    expect(universityTypeFrom("Some College")).toBeUndefined();
    expect(visibilityFrom("Maybe")).toBeUndefined();
  });
});

describe("cells", () => {
  it("turns numbers into text without Excel noise", () => {
    expect(cellText(751024)).toBe("751024");
    expect(cellText(6.5)).toBe("6.5");
    expect(cellText(null)).toBe("");
  });

  it("reads dates the ways people write them", () => {
    expect(dateText(new Date("2027-05-31T00:00:00Z"))).toBe("2027-05-31");
    expect(dateText("31-05-2027")).toBe("2027-05-31");
    expect(dateText("1/6/2027")).toBe("2027-06-01");
    expect(dateText("2027-05-31")).toBe("2027-05-31");
    expect(dateText("next May")).toBe("next May");
  });

  it("splits lists on semicolons", () => {
    expect(splitList("UGC; AICTE;; NAAC ")).toEqual(["UGC", "AICTE", "NAAC"]);
  });

  it("matches names regardless of case and spacing", () => {
    expect(nameKey("  KIIT   University ")).toBe(nameKey("kiit university"));
  });
});
