import { describe, expect, it } from "vitest";

import {
  buildPartnerReport,
  formatHours,
  readPeriod,
  type ReportInput,
} from "./partner-performance";

const T = (iso: string) => new Date(iso);
const anil = { id: "p1", name: "Anil", code: "PT-001", active: true };
const bina = { id: "p2", name: "Bina", code: "PT-002", active: true };
const gone = { id: "p3", name: "Gone", code: "PT-003", active: false };

function input(overrides: Partial<ReportInput> = {}): ReportInput {
  return {
    partners: [anil, bina, gone],
    assignments: [],
    contacts: [],
    current: [],
    sales: [],
    todayStart: T("2026-10-03T00:00:00+05:30"),
    ...overrides,
  };
}

describe("buildPartnerReport", () => {
  it("counts leads given, called, and how fast the first call came", () => {
    const [row] = buildPartnerReport(
      input({
        partners: [anil],
        assignments: [
          {
            leadId: "a",
            partnerId: "p1",
            assignedAt: T("2026-10-01T10:00:00Z"),
            status: "contacted",
          },
          {
            leadId: "b",
            partnerId: "p1",
            assignedAt: T("2026-10-01T10:00:00Z"),
            status: "contacted",
          },
          {
            leadId: "c",
            partnerId: "p1",
            assignedAt: T("2026-10-01T10:00:00Z"),
            status: "new",
          },
        ],
        contacts: [
          { leadId: "a", partnerId: "p1", at: T("2026-10-01T11:00:00Z") },
          { leadId: "a", partnerId: "p1", at: T("2026-10-01T10:30:00Z") },
          { leadId: "b", partnerId: "p1", at: T("2026-10-01T13:00:00Z") },
        ],
      }),
    );
    expect(row).toMatchObject({
      assigned: 3,
      contacted: 2,
      notContacted: 1,
      // First taps 0.5 h and 3 h after: the middle of the two is 1.75.
      medianHoursToContact: 1.8,
    });
  });

  it("counts a lead worked without a tap as contacted, with no time", () => {
    const [row] = buildPartnerReport(
      input({
        partners: [anil],
        assignments: [
          {
            leadId: "a",
            partnerId: "p1",
            assignedAt: T("2026-10-01T10:00:00Z"),
            status: "interested",
          },
        ],
      }),
    );
    expect(row).toMatchObject({ contacted: 1, medianHoursToContact: null });
  });

  it("ignores another partner's taps and taps before the lead was theirs", () => {
    const [row] = buildPartnerReport(
      input({
        partners: [anil],
        assignments: [
          {
            leadId: "a",
            partnerId: "p1",
            assignedAt: T("2026-10-02T10:00:00Z"),
            status: "new",
          },
        ],
        contacts: [
          { leadId: "a", partnerId: "p2", at: T("2026-10-02T11:00:00Z") },
          { leadId: "a", partnerId: "p1", at: T("2026-10-01T11:00:00Z") },
        ],
      }),
    );
    expect(row).toMatchObject({ contacted: 0, notContacted: 1 });
  });

  it("shows today's picture: overdue, interested, admitted, and sales", () => {
    const [row] = buildPartnerReport(
      input({
        partners: [anil],
        current: [
          {
            partnerId: "p1",
            status: "follow_up",
            nextFollowUpAt: T("2026-10-02T09:00:00+05:30"),
          },
          {
            partnerId: "p1",
            status: "interested",
            nextFollowUpAt: T("2026-10-03T09:00:00+05:30"),
          },
          {
            partnerId: "p1",
            status: "not_interested",
            nextFollowUpAt: T("2026-09-01T09:00:00+05:30"),
          },
          {
            partnerId: "p1",
            status: "admission_completed",
            nextFollowUpAt: null,
          },
        ],
        sales: [
          { partnerId: "p1", amountPaise: 500_000 },
          { partnerId: "p1", amountPaise: 100_000 },
          { partnerId: "p2", amountPaise: 999_999 },
        ],
      }),
    );
    expect(row).toMatchObject({
      holding: 4,
      overdueFollowUps: 1,
      interested: 2,
      admitted: 1,
      plansSold: 2,
      salesPaise: 600_000,
    });
  });

  it("puts the busiest first, and leaves out a suspended partner with nothing", () => {
    const rows = buildPartnerReport(
      input({
        assignments: [
          {
            leadId: "a",
            partnerId: "p2",
            assignedAt: T("2026-10-01T10:00:00Z"),
            status: "new",
          },
        ],
      }),
    );
    expect(rows.map((r) => r.partner.name)).toEqual(["Bina", "Anil"]);
  });
});

describe("formatHours", () => {
  it.each([
    [null, "—"],
    [0.25, "15 min"],
    [2.5, "2.5 h"],
    [72, "3 days"],
  ])("%s → %s", (hours, text) => {
    expect(formatHours(hours)).toBe(text);
  });
});

describe("readPeriod", () => {
  it("takes 7, 30 or 90 days, and 30 for anything else", () => {
    expect(readPeriod("7")).toBe(7);
    expect(readPeriod("90")).toBe(90);
    expect(readPeriod("365")).toBe(30);
    expect(readPeriod(undefined)).toBe(30);
  });
});
