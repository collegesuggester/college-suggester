import { ChartColumn } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import { paiseToRupees } from "@/lib/payments/rules";
import { formatHours, readPeriod } from "@/lib/reports/partner-performance";
import { getPartnerReport } from "@/lib/reports/partner-report";

import { ReportsNav } from "../reports-nav";

export const metadata: Metadata = { title: "Partner performance" };

const day = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

/**
 * Who is doing the work (Phase 3): for each partner, leads given in the
 * period, how many were called and how quickly, and how their students
 * stand today. Admins who manage partners; the sales column only for those
 * who may see money.
 */
export default async function PartnerReportPage({
  searchParams,
}: PageProps<"/admin/reports/partners">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "partners.manage")) {
    notFound();
  }
  const days = readPeriod((await searchParams).days);
  const showMoney = can(user.role, "payments.read");
  const { rows, from } = await getPartnerReport(days);

  const th = "px-3 py-2 text-left font-semibold text-gray-700";
  const td = "px-3 py-2 tabular-nums";

  return (
    <div className="grid gap-4">
      <PageHeader
        icon={ChartColumn}
        title="Partner performance"
        description={
          <p className="max-w-3xl">
            Leads given since {day.format(from)}, how many each partner has
            called (a Call or WhatsApp tap in their sheet, or the status moved
            on), and how quickly. The last columns are how their students stand
            today.
          </p>
        }
      />

      <ReportsNav current="/admin/reports/partners" days={days} />

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
          No partners yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full min-w-[56rem] border-collapse text-sm">
            <caption className="sr-only">
              Partner performance, last {days} days
            </caption>
            <thead className="bg-surface-alt">
              <tr>
                <th scope="col" className={th}>
                  Partner
                </th>
                <th scope="col" className={th}>
                  Leads given
                </th>
                <th scope="col" className={th}>
                  Called
                </th>
                <th scope="col" className={th}>
                  Not called
                </th>
                <th scope="col" className={th}>
                  Typical time to first call
                </th>
                <th scope="col" className={th}>
                  Plans sold
                </th>
                {showMoney && (
                  <th scope="col" className={th}>
                    Sales
                  </th>
                )}
                <th scope="col" className={th}>
                  Students now
                </th>
                <th scope="col" className={th}>
                  Overdue follow-ups
                </th>
                <th scope="col" className={th}>
                  Interested
                </th>
                <th scope="col" className={th}>
                  Admitted
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.partner.id} className="border-t border-gray-100">
                  <th
                    scope="row"
                    className="px-3 py-2 text-left font-medium text-ink"
                  >
                    {row.partner.name}
                    {row.partner.code && (
                      <span className="ms-1 text-xs font-normal text-gray-500">
                        {row.partner.code}
                      </span>
                    )}
                    {!row.partner.active && (
                      <Badge tone="gray" className="ms-2">
                        Suspended
                      </Badge>
                    )}
                  </th>
                  <td className={td}>{row.assigned}</td>
                  <td className={td}>{row.contacted}</td>
                  <td
                    className={`${td} ${row.notContacted > 0 ? "font-semibold text-amber-800" : ""}`}
                  >
                    {row.notContacted}
                  </td>
                  <td className={td}>
                    {formatHours(row.medianHoursToContact)}
                  </td>
                  <td className={td}>{row.plansSold}</td>
                  {showMoney && (
                    <td className={td}>
                      {formatRupees(paiseToRupees(row.salesPaise))}
                    </td>
                  )}
                  <td className={td}>{row.holding}</td>
                  <td
                    className={`${td} ${row.overdueFollowUps > 0 ? "font-semibold text-amber-800" : ""}`}
                  >
                    {row.overdueFollowUps}
                  </td>
                  <td className={td}>{row.interested}</td>
                  <td className={td}>{row.admitted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-gray-500">
        &ldquo;Typical&rdquo; is the middle value, so one very slow call
        doesn&rsquo;t hide a partner who is usually quick. Plans sold count
        sales credited to the partner: their payment link, or marked when
        recorded offline.
      </p>
    </div>
  );
}
