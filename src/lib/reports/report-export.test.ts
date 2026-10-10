import { describe, expect, it } from "vitest";

import { buildChannelReport } from "./channel-performance";
import type { PartnerRow } from "./partner-performance";
import {
  channelReportSheets,
  partnerReportSheet,
  reportFileName,
} from "./report-export";

const PARTNER: PartnerRow = {
  partner: { id: "p1", name: "=Anil Das", code: "PT-001", active: false },
  assigned: 10,
  contacted: 8,
  notContacted: 2,
  medianHoursToContact: 2.5,
  plansSold: 3,
  salesPaise: 1_500_000,
  holding: 12,
  overdueFollowUps: 1,
  interested: 4,
  admitted: 2,
};

describe("the partner report sheet", () => {
  it("has a heading for every value, money included for admins", () => {
    const sheet = partnerReportSheet([PARTNER], { showMoney: true });
    expect(sheet.rows[0]).toHaveLength(sheet.headings.length);
    expect(sheet.rows[0]).toEqual([
      "'=Anil Das",
      "PT-001",
      "Suspended",
      10,
      8,
      2,
      2.5,
      3,
      15_000,
      12,
      1,
      4,
      2,
    ]);
  });

  it("leaves the money out for those who can't see it", () => {
    const sheet = partnerReportSheet(
      [{ ...PARTNER, medianHoursToContact: null }],
      { showMoney: false },
    );
    expect(sheet.headings).not.toContain("Sales (Rs)");
    expect(sheet.rows[0]).toHaveLength(sheet.headings.length);
    expect(sheet.rows[0]![6]).toBe("");
  });
});

describe("the channel report sheets", () => {
  const report = buildChannelReport(
    [
      { channel: "google", campaign: "BTech 2026", paid: true },
      { channel: "instagram", campaign: null, paid: false },
    ],
    [{ channel: "google", campaign: "BTech 2026", amountPaise: 500_000 }],
  );

  it("lists channels with a total, then campaigns", () => {
    const [channels, campaigns] = channelReportSheets(report, {
      showMoney: true,
    });
    expect(channels!.headings).toEqual([
      "Channel",
      "Leads",
      "Paid since",
      "Conversion (%)",
      "Money received (Rs)",
      "Payments",
    ]);
    expect(channels!.rows).toEqual([
      ["Google", 1, 1, 100, 5000, 1],
      ["Instagram", 1, 0, 0, 0, 0],
      ["All channels", 2, 1, 50, 5000, 1],
    ]);
    expect(campaigns!.rows).toEqual([["BTech 2026", 1, 1, 100, 5000, 1]]);
  });

  it("leaves the money out for those who can't see it", () => {
    const [channels] = channelReportSheets(report, { showMoney: false });
    expect(channels!.headings).toHaveLength(4);
    expect(channels!.rows[0]).toEqual(["Google", 1, 1, 100]);
  });
});

it("names the file after the report, the period and the day", () => {
  expect(reportFileName("partner", 30, new Date("2026-10-10T20:00:00Z"))).toBe(
    "partner-report-30-days-2026-10-11.xlsx",
  );
});
