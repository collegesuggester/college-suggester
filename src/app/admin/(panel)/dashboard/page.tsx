import {
  BellRing,
  CalendarDays,
  ChartColumn,
  ChartNoAxesColumn,
  CircleUserRound,
  Handshake,
  Inbox,
  IndianRupee,
  LayoutDashboard,
  PhoneCall,
  Plus,
  TrendingUp,
  UserCheck,
  UserPlus,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  EmptyState,
  GroupHeading,
  PanelCard,
} from "@/components/admin/panel-card";
import {
  headerActionClasses,
  PageHeader,
} from "@/components/admin/page-header";
import { StatCard, StatGrid } from "@/components/admin/stat-card";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import {
  firstNameOf,
  greetingInIndia,
  todayInWordsInIndia,
} from "@/lib/greeting";
import { getDashboardStats } from "@/lib/leads/dashboard";
import { exportWords } from "@/lib/leads/lead-export";
import { getPaymentStats } from "@/lib/payments/payment-lists";
import { paiseToRupees } from "@/lib/payments/rules";

export const metadata: Metadata = { title: "Dashboard" };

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
  const canAddLeads = can(user.role, "leads.import");

  // Lead sources: one series, ranked largest first, one hue (docs/05).
  const sources = [...stats.bySource].sort((a, b) => b.count - a.count);
  const sourceTotal = sources.reduce((sum, row) => sum + row.count, 0);
  const sourceMax = sources[0]?.count ?? 0;

  return (
    <div className="grid gap-8">
      <PageHeader
        icon={LayoutDashboard}
        eyebrow={`${greetingInIndia()}, ${firstNameOf(user.name)}`}
        title="Dashboard"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-medium text-gray-700">
              <CalendarDays aria-hidden="true" className="size-4" />
              {todayInWordsInIndia()}
            </span>
            <span aria-hidden="true">·</span>
            Today is the Indian day. Archived leads are not counted.
          </span>
        }
        actions={
          <>
            {canAddLeads && (
              <Link
                href="/admin/leads/new"
                className={headerActionClasses.primary}
              >
                <Plus aria-hidden="true" className="size-4" />
                Add a lead
              </Link>
            )}
            <Link href="/admin" className={headerActionClasses.secondary}>
              <Inbox aria-hidden="true" className="size-4" />
              Open the inbox
            </Link>
          </>
        }
      />

      <section aria-labelledby="attention-heading" className="grid gap-4">
        <GroupHeading id="attention-heading" icon={BellRing}>
          Needs attention
        </GroupHeading>
        <StatGrid>
          <StatCard
            icon={UserPlus}
            label="Not assigned yet"
            value={stats.unassigned}
            note="Give them to a partner"
            href="/admin?assignee=unassigned"
            attention
          />
          <StatCard
            icon={CircleUserRound}
            label="Assigned, not contacted"
            value={stats.untouched}
            note="Still marked New"
            href="/admin?status=new"
            attention
          />
          {canPartners && (
            <StatCard
              icon={Handshake}
              label="Partner applications waiting"
              value={stats.applicationsPending}
              note="Check documents, then approve"
              href="/admin/partners"
              attention
            />
          )}
          {money && (
            <StatCard
              icon={Wallet}
              label="Paid, no mentor yet"
              value={money.paidWithoutMentor}
              note="Assign a partner today"
              href="/admin?assignee=unassigned&status=subscription_purchased"
              attention
            />
          )}
        </StatGrid>
      </section>

      <section aria-labelledby="glance-heading" className="grid gap-4">
        <GroupHeading id="glance-heading" icon={ChartNoAxesColumn}>
          At a glance
        </GroupHeading>
        <StatGrid className="xl:grid-cols-3">
          <StatCard
            icon={Inbox}
            tone="blue"
            label="Leads today"
            value={stats.leadsToday}
            href="/admin"
          />
          <StatCard
            icon={TrendingUp}
            tone="sky"
            label="Leads, last 7 days"
            value={stats.leadsThisWeek}
          />
          <StatCard
            icon={UsersRound}
            tone="indigo"
            label="Leads in total"
            value={stats.leadsTotal}
            href="/admin"
          />
          <StatCard
            icon={PhoneCall}
            tone="green"
            label="Call and WhatsApp taps today"
            value={stats.tapsToday}
            note={`${stats.tapsThisWeek.toLocaleString("en-IN")} in the last 7 days`}
          />
          {canPartners && (
            <StatCard
              icon={UserCheck}
              tone="violet"
              label="Active partners"
              value={stats.activePartners}
              href="/admin/partners"
            />
          )}
          {money && (
            <StatCard
              icon={IndianRupee}
              tone="orange"
              label="Collected this month"
              value={money.collectedThisMonthPaise}
              display={formatRupees(
                paiseToRupees(money.collectedThisMonthPaise),
              )}
              note={`${money.plansSoldThisMonth} ${money.plansSoldThisMonth === 1 ? "plan" : "plans"} sold`}
              href="/admin/payments?status=paid"
            />
          )}
        </StatGrid>
      </section>

      <PanelCard
        id="sources"
        icon={ChartColumn}
        title="Where leads came from, last 30 days"
        subtitle={
          sourceTotal > 0
            ? `${sourceTotal.toLocaleString("en-IN")} ${sourceTotal === 1 ? "lead" : "leads"}, largest source first`
            : undefined
        }
      >
        {sources.length === 0 ? (
          <EmptyState
            icon={ChartColumn}
            title="No leads in the last 30 days."
            className="border-gray-200 bg-gray-50/60 py-8"
          >
            Each enquiry is counted under the place it came from: Google,
            Instagram, a campaign page, a partner…
          </EmptyState>
        ) : (
          <ul className="grid gap-3.5">
            {sources.map((row) => {
              const share = Math.round((row.count / sourceTotal) * 100);
              const name = exportWords(row.source);
              return (
                <li
                  key={row.source}
                  title={`${name}: ${row.count} (${share}%)`}
                  className="grid grid-cols-[minmax(7rem,12rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm"
                >
                  <span className="truncate font-medium text-gray-700">
                    {name}
                  </span>
                  <span aria-hidden="true" className="h-3 w-full">
                    <span
                      className="block h-full rounded-e-[4px] bg-primary-600"
                      style={{
                        width: `${Math.max(2, (row.count / sourceMax) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="text-end text-gray-900 tabular-nums">
                    <span className="font-semibold">
                      {row.count.toLocaleString("en-IN")}
                    </span>
                    <span className="ms-1.5 text-gray-500">{share}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </PanelCard>
    </div>
  );
}
