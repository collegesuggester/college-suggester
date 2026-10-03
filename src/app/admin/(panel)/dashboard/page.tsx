import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Route } from "next";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getDashboardStats } from "@/lib/leads/dashboard";
import { formatRupees } from "@/lib/catalogue/format";
import { exportWords } from "@/lib/leads/lead-export";
import { getPaymentStats } from "@/lib/payments/payment-lists";
import { paiseToRupees } from "@/lib/payments/rules";

export const metadata: Metadata = { title: "Dashboard" };

function Tile({
  label,
  value,
  display,
  note,
  href,
  tone = "plain",
}: {
  label: string;
  value: number;
  /** Shown instead of the number, e.g. an amount in rupees. */
  display?: string;
  note?: string;
  href?: string;
  tone?: "plain" | "alert";
}) {
  const body = (
    <>
      <dt className="text-sm text-gray-600">{label}</dt>
      <dd
        className={`text-3xl font-bold tabular-nums ${
          tone === "alert" && value > 0 ? "text-amber-700" : "text-ink"
        }`}
      >
        {display ?? value}
      </dd>
      {note && <dd className="text-xs text-gray-500">{note}</dd>}
    </>
  );
  const classes = "rounded-lg border border-gray-200 bg-white p-4";
  return href ? (
    <Link
      href={href as Route}
      className={`${classes} block hover:border-primary-300 hover:bg-primary-50`}
    >
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

/** What needs attention today (A1). Staff who may read leads. */
export default async function DashboardPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "leads.read")) {
    notFound();
  }
  const canPayments = can(user.role, "payments.read");
  const [stats, money] = await Promise.all([
    getDashboardStats(),
    // Money is for admins only, never everyone who reads leads.
    canPayments ? getPaymentStats() : null,
  ]);
  const canPartners = can(user.role, "partners.manage");

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-xl font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-600">
          Today is the Indian day. Archived leads are not counted.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Leads today" value={stats.leadsToday} href="/admin" />
        <Tile label="Leads, last 7 days" value={stats.leadsThisWeek} />
        <Tile label="Leads in total" value={stats.leadsTotal} href="/admin" />
        <Tile
          label="Not assigned yet"
          value={stats.unassigned}
          note="Give them to a partner"
          href="/admin?assignee=unassigned"
          tone="alert"
        />
        <Tile
          label="Assigned, not contacted"
          value={stats.untouched}
          note="Still marked New"
          href="/admin?status=new"
          tone="alert"
        />
        {canPartners && (
          <Tile
            label="Partner applications waiting"
            value={stats.applicationsPending}
            href="/admin/partners/applications"
            tone="alert"
          />
        )}
        {canPartners && (
          <Tile
            label="Active partners"
            value={stats.activePartners}
            href="/admin/partners"
          />
        )}
        {money && (
          <Tile
            label="Collected this month"
            value={money.collectedThisMonthPaise}
            display={formatRupees(paiseToRupees(money.collectedThisMonthPaise))}
            note={`${money.plansSoldThisMonth} ${money.plansSoldThisMonth === 1 ? "plan" : "plans"} sold`}
            href="/admin/payments?status=paid"
          />
        )}
        {money && (
          <Tile
            label="Paid, no mentor yet"
            value={money.paidWithoutMentor}
            note="Assign a partner today"
            href="/admin?assignee=unassigned&status=subscription_purchased"
            tone="alert"
          />
        )}
        <Tile
          label="Call and WhatsApp taps today"
          value={stats.tapsToday}
          note={`${stats.tapsThisWeek} in the last 7 days`}
        />
      </dl>

      <section aria-labelledby="sources-heading">
        <h2
          id="sources-heading"
          className="font-heading font-semibold text-ink"
        >
          Where leads came from, last 30 days
        </h2>
        {stats.bySource.length === 0 ? (
          <p className="mt-2 text-sm text-gray-600">
            No leads in the last 30 days.
          </p>
        ) : (
          <ul className="mt-2 grid max-w-md gap-1">
            {stats.bySource.map((row) => (
              <li
                key={row.source}
                className="flex justify-between rounded-md border border-gray-200 bg-white px-3 py-2 text-sm"
              >
                <span>{exportWords(row.source)}</span>
                <span className="font-medium tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
