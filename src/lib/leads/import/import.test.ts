import { describe, expect, it } from "vitest";

import {
  detectMapping,
  missingRequired,
  readMapping,
  unmatchedColumns,
} from "./columns";
import { parseCsv } from "./csv";
import {
  assignInTurn,
  phoneProblem,
  planLeadImport,
  readEnquiryDate,
} from "./plan";

const TEMPLATE_HEADERS = [
  "Student Name *",
  "Mobile Number *",
  "WhatsApp Number",
  "Email",
  "Class / Qualification",
  "Course Interested",
  "12th Percentage",
  "Entrance Exam",
  "Preferred City",
  "Preferred State",
  "Budget",
  "Source",
  "Campaign",
  "Enquiry Date",
  "Remarks",
];

describe("parseCsv", () => {
  it("reads quotes, commas and line breaks inside quotes", () => {
    expect(parseCsv('a,"b,c","d ""e""","f\ng"\r\n1,2,3,4\n')).toEqual([
      ["a", "b,c", 'd "e"', "f\ng"],
      ["1", "2", "3", "4"],
    ]);
  });

  it("drops the Excel byte-order mark and blank lines", () => {
    expect(parseCsv("﻿Name,Phone\n\nAsha,9876543210")).toEqual([
      ["Name", "Phone"],
      ["Asha", "9876543210"],
    ]);
  });
});

describe("detectMapping", () => {
  it("knows every heading of the template", () => {
    const mapping = detectMapping(TEMPLATE_HEADERS);
    expect(mapping.name).toBe(0);
    expect(mapping.phone).toBe(1);
    expect(mapping.remarks).toBe(14);
    expect(missingRequired(mapping)).toEqual([]);
    expect(unmatchedColumns(TEMPLATE_HEADERS, mapping)).toEqual([]);
  });

  it("recognises the wording of other sheets", () => {
    const headers = ["Full Name", "Contact No.", "E-mail", "Ad Name", "Stuff"];
    const mapping = detectMapping(headers);
    expect(mapping.name).toBe(0);
    expect(mapping.phone).toBe(1);
    expect(mapping.email).toBe(2);
    expect(mapping.campaign).toBe(3);
    expect(unmatchedColumns(headers, mapping)).toEqual([
      { index: 4, heading: "Stuff" },
    ]);
  });

  it("reports the required columns it could not find", () => {
    expect(missingRequired(detectMapping(["Email", "City"]))).toEqual([
      "name",
      "phone",
    ]);
  });

  it("lets a column serve one field only", () => {
    const mapping = detectMapping(["Phone", "Mobile"]);
    expect(mapping.phone).toBe(0);
    expect(mapping.whatsapp).toBeNull();
  });

  it("reads a stored mapping back, dropping anything unusable", () => {
    const mapping = readMapping({ name: 0, phone: 9, email: "x" }, 3);
    expect(mapping.name).toBe(0);
    expect(mapping.phone).toBeNull();
    expect(mapping.email).toBeNull();
  });
});

describe("planLeadImport", () => {
  const mapping = detectMapping(TEMPLATE_HEADERS);
  const defaults = { source: "instagram" as const, campaign: "Sept ads" };
  const row = (overrides: Partial<Record<number, string>> = {}) => {
    const cells = TEMPLATE_HEADERS.map(() => "");
    cells[0] = "Asha Rao";
    cells[1] = "9876543210";
    for (const [index, value] of Object.entries(overrides)) {
      cells[Number(index)] = value!;
    }
    return cells;
  };
  const plan = (rows: string[][]) =>
    planLeadImport({ rows, mapping, defaults });

  it("accepts a row with only a name and a number, and applies the defaults", () => {
    const [result] = plan([row()]);
    expect(result).toMatchObject({ row: 2, status: "ok" });
    if (result?.status !== "ok") throw new Error("expected ok");
    expect(result.lead.phone).toBe("919876543210");
    expect(result.lead.sourceChannel).toBe("instagram");
    expect(result.lead.campaign).toBe("Sept ads");
  });

  it("says what is wrong with a mobile number, with the sheet's row number", () => {
    const rows = [row(), row({ 1: "98765432" }), row({ 1: "5876543210" })];
    const result = plan(rows);
    expect(result[1]).toEqual({
      row: 3,
      status: "invalid",
      errors: ["Mobile number has 8 digits (it needs 10)."],
    });
    expect(result[2]).toMatchObject({ row: 4, status: "invalid" });
    expect(phoneProblem("5876543210")).toMatch(/start with 6, 7, 8 or 9/);
    expect(phoneProblem("")).toMatch(/missing/);
  });

  it("reads +91, spaces and Excel's scientific notation", () => {
    const rows = [row({ 1: "+91 98765 43211" }), row({ 1: "9.87654322E9" })];
    const [a, b] = plan(rows);
    expect(a).toMatchObject({ status: "ok" });
    expect(b).toMatchObject({ status: "ok" });
    if (b?.status === "ok") expect(b.lead.phone).toBe("919876543220");
  });

  it("flags a number repeated in the same sheet, and keeps the first", () => {
    const [first, second] = plan([row(), row({ 0: "Asha again" })]);
    expect(first).toMatchObject({ status: "ok" });
    expect(second).toEqual({
      row: 3,
      status: "repeated",
      phone: "919876543210",
      firstRow: 2,
    });
  });

  it("maps the template's dropdown words", () => {
    const [result] = plan([
      row({
        4: "Class 12 (passed)",
        10: "₹5-10 Lakh",
        11: "Facebook",
        13: "10-09-2026",
        6: "72%",
      }),
    ]);
    if (result?.status !== "ok") throw new Error(JSON.stringify(result));
    expect(result.lead.classQualification).toBe("class-12-passed");
    expect(result.lead.budget).toEqual({ min: 500000, max: 1000000 });
    expect(result.lead.sourceChannel).toBe("facebook");
    expect(result.lead.enquiryDate).toBe("2026-09-10");
    expect(result.lead.percentage).toBe(72);
  });

  it("refuses an unknown budget, source, percentage or date, all at once", () => {
    const [result] = plan([
      row({ 10: "cheap", 11: "TikTok", 6: "150", 13: "31-02-2026" }),
    ]);
    if (result?.status !== "invalid") throw new Error("expected invalid");
    expect(result.errors).toHaveLength(4);
  });

  it("keeps a class it doesn't know as typed", () => {
    const [result] = plan([row({ 4: "Class 11" })]);
    if (result?.status !== "ok") throw new Error("expected ok");
    expect(result.lead.classQualification).toBe("Class 11");
  });
});

describe("readEnquiryDate", () => {
  it("reads day-first and ISO dates, and nothing else", () => {
    expect(readEnquiryDate("05/09/2026")).toBe("2026-09-05");
    expect(readEnquiryDate("2026-09-05T00:00:00.000Z")).toBe("2026-09-05");
    expect(readEnquiryDate("yesterday")).toBeNull();
    expect(readEnquiryDate("31-04-2026")).toBeNull();
  });
});

describe("assignInTurn", () => {
  it("gives everything to one partner, or shares evenly, or leaves it open", () => {
    expect(assignInTurn([1, 2, 3], ["a"]).map((x) => x.partnerId)).toEqual([
      "a",
      "a",
      "a",
    ]);
    expect(
      assignInTurn([1, 2, 3, 4], ["a", "b"]).map((x) => x.partnerId),
    ).toEqual(["a", "b", "a", "b"]);
    expect(assignInTurn([1], []).map((x) => x.partnerId)).toEqual([null]);
  });
});
