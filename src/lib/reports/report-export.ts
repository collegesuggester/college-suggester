/**
 * The Partner and Channel reports as spreadsheets: the same numbers as the
 * pages, for the client's own records and for paying partners. The money
 * columns are left out for anyone who can't see money, as on the pages.
 * Pure, so the rows are unit-tested; the export routes write the files.
 */
import { exportWords, istStamp, safeCell } from "@/lib/leads/lead-export";
import { paiseToRupees } from "@/lib/payments/rules";

import type { ChannelReport, ChannelRow } from "./channel-performance";
import type { PartnerRow, ReportPeriod } from "./partner-performance";

export type Cell = string | number;
export type Sheet = { name: string; headings: string[]; rows: Cell[][] };

export function partnerReportSheet(
  rows: PartnerRow[],
  options: { showMoney: boolean },
): Sheet {
  const headings = [
    "Partner",
    "Partner ID",
    "Status",
    "Leads given",
    "Called",
    "Not called",
    "Typical hours to first call",
    "Plans sold",
    ...(options.showMoney ? ["Sales (Rs)"] : []),
    "Students now",
    "Overdue follow-ups",
    "Interested",
    "Admitted",
  ];
  return {
    name: "Partners",
    headings,
    rows: rows.map((row) => [
      safeCell(row.partner.name),
      row.partner.code ?? "",
      row.partner.active ? "Active" : "Suspended",
      row.assigned,
      row.contacted,
      row.notContacted,
      row.medianHoursToContact ?? "",
      row.plansSold,
      ...(options.showMoney ? [paiseToRupees(row.salesPaise)] : []),
      row.holding,
      row.overdueFollowUps,
      row.interested,
      row.admitted,
    ]),
  };
}

function channelRows(
  rows: ChannelRow[],
  label: (key: string) => string,
  showMoney: boolean,
): Cell[][] {
  return rows.map((row) => [
    safeCell(label(row.key)),
    row.leads,
    row.paidLeads,
    row.conversion ?? "",
    ...(showMoney ? [paiseToRupees(row.revenuePaise), row.paymentsCount] : []),
  ]);
}

/** Two sheets: channels with their total, then named campaigns. */
export function channelReportSheets(
  report: ChannelReport,
  options: { showMoney: boolean },
): Sheet[] {
  const columns = [
    "Leads",
    "Paid since",
    "Conversion (%)",
    ...(options.showMoney ? ["Money received (Rs)", "Payments"] : []),
  ];
  return [
    {
      name: "Channels",
      headings: ["Channel", ...columns],
      rows: [
        ...channelRows(report.channels, exportWords, options.showMoney),
        ...channelRows([report.total], () => "All channels", options.showMoney),
      ],
    },
    {
      name: "Campaigns",
      headings: ["Campaign", ...columns],
      rows: channelRows(report.campaigns, (key) => key, options.showMoney),
    },
  ];
}

/** "partner-report-30-days-2026-10-10.xlsx" */
export function reportFileName(
  report: "partner" | "channel",
  days: ReportPeriod,
  now: Date,
): string {
  return `${report}-report-${days}-days-${istStamp(now).slice(0, 10)}.xlsx`;
}
