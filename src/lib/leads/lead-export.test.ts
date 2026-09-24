import { describe, expect, it } from "vitest";

import {
  EXPORT_HEADINGS,
  exportFileName,
  exportPhone,
  exportRow,
  exportWords,
  istStamp,
  safeCell,
  type ExportLead,
} from "./lead-export";

const lead: ExportLead = {
  code: "LD-000012",
  createdAt: new Date("2026-09-25T09:00:00Z"),
  name: "Asha Rao",
  phone: "919876543210",
  whatsappPhone: null,
  email: "asha@example.com",
  classQualification: "class-12",
  course: "B.Tech CSE",
  percentage: 72.5,
  entranceExam: null,
  city: "Pune",
  budgetMin: 800000,
  budgetMax: 1200000,
  status: "follow_up",
  sourceChannel: "walk_in",
  campaign: null,
  origin: "admin_added",
  partnerCode: "PT-001",
  partnerName: "Test Partner",
  enquiryCount: 2,
  lastEnquiredAt: new Date("2026-09-25T10:00:00Z"),
  nextFollowUpAt: null,
  lastRemark: "Call after 5",
  phoneVerified: false,
};

describe("safeCell", () => {
  it("stops a stranger's text from running as a formula", () => {
    expect(safeCell('=HYPERLINK("http://x")')).toBe('\'=HYPERLINK("http://x")');
    expect(safeCell("+91 98765")).toBe("'+91 98765");
    expect(safeCell("-2+3")).toBe("'-2+3");
    expect(safeCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("leaves ordinary text alone", () => {
    expect(safeCell("Asha Rao")).toBe("Asha Rao");
    expect(safeCell(null)).toBe("");
  });
});

describe("exportRow", () => {
  it("has one value for every heading", () => {
    expect(exportRow(lead)).toHaveLength(EXPORT_HEADINGS.length);
  });

  it("writes times in Indian time, and codes as words", () => {
    const row = exportRow(lead);
    expect(row[1]).toBe("2026-09-25 14:30");
    expect(row[13]).toBe("Follow up");
    expect(row[14]).toBe("Walk in");
    expect(row[16]).toBe("Admin added");
  });

  it("leaves what is missing empty", () => {
    const row = exportRow({ ...lead, phone: null, nextFollowUpAt: null });
    expect(row[3]).toBe("");
    expect(row[21]).toBe("");
  });

  it("neutralises a formula in a name", () => {
    expect(exportRow({ ...lead, name: "=cmd|' /C calc'!A0" })[2]).toBe(
      "'=cmd|' /C calc'!A0",
    );
  });
});

describe("helpers", () => {
  it("formats numbers, times and file names", () => {
    expect(exportPhone("919876543210")).toBe("+91 98765 43210");
    expect(exportPhone(null)).toBe("");
    expect(istStamp(null)).toBe("");
    expect(exportWords("not_interested")).toBe("Not interested");
    expect(exportFileName(new Date("2026-09-25T20:00:00Z"))).toBe(
      "leads-2026-09-26.xlsx",
    );
  });
});
