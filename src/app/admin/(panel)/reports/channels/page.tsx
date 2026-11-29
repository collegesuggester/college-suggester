import { Megaphone } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import { exportWords } from "@/lib/leads/lead-export";
import { paiseToRupees } from "@/lib/payments/rules";
import type { ChannelRow } from "@/lib/reports/channel-performance";
import { getChannelReport } from "@/lib/reports/channel-report";
import { readPeriod } from "@/lib/reports/partner-performance";

import { ReportsNav } from "../reports-nav";

export const metadata: Metadata = { title: "Channels" };

const day = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

function Table({
  caption,
  first,
  rows,
  total,
  showMoney,
  label,
}: {
  caption: string;
  first: string;
  rows: ChannelRow[];
  total?: ChannelRow;
  showMoney: boolean;
  label: (key: string) => string;
}) {
  const th = "px-3 py-2 text-left font-semibold text-gray-700";
  const td = "px-3 py-2 tabular-nums";
  const line = (row: ChannelRow, name: string, strong = false) => (
    <tr
      key={row.key}
      className={`border-t border-gray-100 ${strong ? "bg-surface-alt font-semibold" : ""}`}
    >
      <th scope="row" className="px-3 py-2 text-left font-medium text-ink">
        {name}
      </th>
      <td className={td}>{row.leads}</td>
      <td className={td}>{row.paidLeads}</td>
      <td className={td}>
        {row.conversion === null ? "—" : `${row.conversion}%`}
      </td>
      {showMoney && (
        <td className={td}>{formatRupees(paiseToRupees(row.revenuePaise))}</td>
      )}
    </tr>
  );
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-surface-alt">
          <tr>
            <th scope="col" className={th}>
              {first}
            </th>
            <th scope="col" className={th}>
              Leads
            </th>
            <th scope="col" className={th}>
              Paid since
            </th>
            <th scope="col" className={th}>
              Conversion
            </th>
            {showMoney && (
              <th scope="col" className={th}>
                Money received
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => line(row, label(row.key)))}
          {total && line(total, "All channels", true)}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Where students come from, and which channels bring paying ones (Phase
 * 3). First touch: a student keeps the channel that first brought them.
 * Admins who read leads; the money column only for those who see money.
 */
export default async function ChannelReportPage({
  searchParams,
}: PageProps<"/admin/reports/channels">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "partners.manage")) {
    notFound();
  }
  const days = readPeriod((await searchParams).days);
  const showMoney = can(user.role, "payments.read");
  const report = await getChannelReport(days);

  return (
    <div className="grid gap-4">
      <PageHeader
        icon={Megaphone}
        title="Channels"
        description={
          <p className="max-w-3xl">
            Leads that arrived since {day.format(report.from)}, by the channel
            that first brought them, and how many of those have paid since.
            Money received is what was paid in the period, counted where each
            paying student first came from.
          </p>
        }
      />

      <ReportsNav current="/admin/reports/channels" days={days} />

      {report.channels.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
          No leads or payments in this period.
        </div>
      ) : (
        <Table
          caption={`Channels, last ${days} days`}
          first="Channel"
          rows={report.channels}
          total={report.total}
          showMoney={showMoney}
          label={exportWords}
        />
      )}

      <h2 className="mt-2 text-lg font-bold">Campaigns</h2>
      {report.campaigns.length === 0 ? (
        <p className="text-sm text-gray-600">
          No named campaigns in this period. Ads tagged with a campaign
          (utm_campaign in the ad&rsquo;s link) appear here.
        </p>
      ) : (
        <Table
          caption={`Campaigns, last ${days} days`}
          first="Campaign"
          rows={report.campaigns}
          showMoney={showMoney}
          label={(key) => key}
        />
      )}
    </div>
  );
}
