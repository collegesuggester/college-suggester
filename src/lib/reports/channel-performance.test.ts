import { describe, expect, it } from "vitest";

import { buildChannelReport, MAX_CAMPAIGNS } from "./channel-performance";

const lead = (
  channel: string,
  paid = false,
  campaign: string | null = null,
) => ({
  channel,
  campaign,
  paid,
});
const pay = (
  channel: string,
  amountPaise: number,
  campaign: string | null = null,
) => ({
  channel,
  campaign,
  amountPaise,
});

describe("buildChannelReport", () => {
  it("counts leads, paying leads and conversion per channel", () => {
    const report = buildChannelReport(
      [
        lead("instagram", true),
        lead("instagram"),
        lead("instagram"),
        lead("instagram"),
        lead("google", true),
      ],
      [],
    );
    expect(report.channels.find((r) => r.key === "instagram")).toMatchObject({
      leads: 4,
      paidLeads: 1,
      conversion: 25,
    });
    expect(report.channels.find((r) => r.key === "google")).toMatchObject({
      leads: 1,
      conversion: 100,
    });
    expect(report.total).toMatchObject({
      leads: 5,
      paidLeads: 2,
      conversion: 40,
    });
  });

  it("puts money where the paying student first came from", () => {
    const report = buildChannelReport(
      [lead("google")],
      [
        pay("google", 500_000),
        pay("google", 100_000),
        pay("youtube", 1_000_000),
      ],
    );
    expect(report.channels.map((r) => r.key)).toEqual(["youtube", "google"]);
    expect(report.channels[0]).toMatchObject({
      revenuePaise: 1_000_000,
      paymentsCount: 1,
      // Paid in the period, but arrived earlier: no lead in this period.
      leads: 0,
      conversion: null,
    });
    expect(report.total.revenuePaise).toBe(1_600_000);
  });

  it("lists named campaigns only, the strongest first, at most fifteen", () => {
    const leads = [
      lead("instagram", false, "KIIT Reels"),
      lead("instagram", true, "KIIT Reels"),
      lead("google", false, " "),
      lead("google", false, null),
      ...Array.from({ length: 20 }, (_, i) =>
        lead("facebook", false, `Ad ${i}`),
      ),
    ];
    const report = buildChannelReport(leads, [
      pay("instagram", 500_000, "KIIT Reels"),
    ]);
    expect(report.campaigns).toHaveLength(MAX_CAMPAIGNS);
    expect(report.campaigns[0]).toMatchObject({
      key: "KIIT Reels",
      leads: 2,
      paidLeads: 1,
      revenuePaise: 500_000,
    });
    expect(report.campaigns.map((r) => r.key)).not.toContain(" ");
  });

  it("is empty, not broken, with no data", () => {
    expect(buildChannelReport([], [])).toEqual({
      channels: [],
      campaigns: [],
      total: {
        key: "total",
        leads: 0,
        paidLeads: 0,
        conversion: null,
        revenuePaise: 0,
        paymentsCount: 0,
      },
    });
  });
});
