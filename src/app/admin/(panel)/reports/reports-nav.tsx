import type { Route } from "next";
import Link from "next/link";

import {
  REPORT_PERIODS,
  type ReportPeriod,
} from "@/lib/reports/partner-performance";

const REPORTS = [
  { href: "/admin/reports/partners", label: "Partners" },
  { href: "/admin/reports/channels", label: "Channels" },
] as const;

const tab = (active: boolean) =>
  active
    ? "rounded-md bg-primary-700 px-3 py-2 font-semibold text-white"
    : "rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-700 hover:bg-gray-50";

/**
 * Which report, and over how long; the period carries across reports. The
 * download is the report on the screen, for the same period.
 */
export function ReportsNav({
  current,
  days,
}: {
  current: (typeof REPORTS)[number]["href"];
  days: ReportPeriod;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <nav aria-label="Reports" className="flex gap-2">
        {REPORTS.map((report) => (
          <Link
            key={report.href}
            href={`${report.href}?days=${days}` as Route}
            aria-current={report.href === current ? "page" : undefined}
            className={tab(report.href === current)}
          >
            {report.label}
          </Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Period" className="flex gap-2">
          {REPORT_PERIODS.map((period) => (
            <Link
              key={period}
              href={`${current}?days=${period}` as Route}
              aria-current={period === days ? "page" : undefined}
              className={tab(period === days)}
            >
              Last {period} days
            </Link>
          ))}
        </nav>
        {/* A file, not a page: a plain link. */}
        <a
          href={`${current}/export?days=${days}`}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 font-semibold text-ink hover:bg-gray-50"
        >
          Download Excel
        </a>
      </div>
    </div>
  );
}
