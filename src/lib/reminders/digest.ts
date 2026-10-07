import "server-only";

import { siteConfig } from "@/config/site";
import { todayInIndia } from "@/lib/catalogue/university-schema";
import { formatRupees } from "@/lib/catalogue/format";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/notifications/email";
import { SOLD_STATUSES } from "@/lib/payments/refund-rules";
import { paiseToRupees } from "@/lib/payments/rules";

import {
  adminDigestEmail,
  type DigestLead,
  partnerDigestEmail,
} from "./digest-text";

/**
 * The morning reminders (Phase 3): each active partner gets their calls for
 * the day, and the admin team a summary of yesterday and what is waiting.
 * Run once a day by the server's timer (deploy/systemd), through
 * /api/cron/daily-digest. Runs at most once per Indian day: a second call,
 * or a timer that fires twice, finds the day already done.
 */

/** Students the partner no longer needs to chase. */
const FINISHED = ["not_interested", "admission_completed"] as const;

/** "Given a day or more ago and never worked" starts after 24 hours. */
const NOT_CALLED_AFTER_MS = 24 * 60 * 60 * 1000;

function indianMidnight(day: string): Date {
  return new Date(`${day}T00:00:00+05:30`);
}

export type DigestResult =
  | { status: "skipped"; day: string }
  | { status: "sent"; day: string; partnerEmails: number; adminEmails: number };

export async function runDailyDigest(now = new Date()): Promise<DigestResult> {
  const day = todayInIndia(now);
  try {
    await db.scheduledRun.create({ data: { job: "daily-digest", day } });
  } catch (error) {
    // Already ran today (unique job + day).
    if ((error as { code?: string }).code === "P2002") {
      return { status: "skipped", day };
    }
    throw error;
  }

  const todayStart = indianMidnight(day);
  const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
  const base = siteConfig.url.replace(/\/$/, "");

  const [partners, leads] = await Promise.all([
    db.user.findMany({
      where: { role: "partner", status: "active", email: { not: null } },
      select: { id: true, name: true, email: true },
    }),
    db.lead.findMany({
      where: {
        archivedAt: null,
        assignedPartnerId: { not: null },
        status: { notIn: [...FINISHED] },
      },
      orderBy: { nextFollowUpAt: "asc" },
      select: {
        code: true,
        name: true,
        status: true,
        assignedPartnerId: true,
        assignedAt: true,
        partnerSeenAt: true,
        nextFollowUpAt: true,
      },
    }),
  ]);

  let partnerEmails = 0;
  let overdueTotal = 0;
  let notCalledTotal = 0;
  for (const partner of partners) {
    const mine = leads.filter((lead) => lead.assignedPartnerId === partner.id);
    const dueToday: DigestLead[] = [];
    const overdue: DigestLead[] = [];
    const notCalled: DigestLead[] = [];
    for (const lead of mine) {
      const item = { code: lead.code, name: lead.name };
      if (lead.nextFollowUpAt && lead.nextFollowUpAt < todayStart) {
        overdue.push({ ...item, due: todayInIndia(lead.nextFollowUpAt) });
      } else if (lead.nextFollowUpAt && lead.nextFollowUpAt < tomorrowStart) {
        dueToday.push(item);
      } else if (
        lead.status === "new" &&
        lead.assignedAt &&
        now.getTime() - lead.assignedAt.getTime() >= NOT_CALLED_AFTER_MS
      ) {
        notCalled.push(item);
      }
    }
    overdueTotal += overdue.length;
    notCalledTotal += notCalled.length;
    const email = partnerDigestEmail(
      {
        partnerName: partner.name,
        dueToday,
        overdue,
        notCalled,
        unseen: mine.filter((lead) => lead.partnerSeenAt === null).length,
      },
      `${base}/partner`,
    );
    if (email && partner.email) {
      await sendEmail({ to: partner.email, ...email });
      partnerEmails += 1;
    }
  }

  const [leadsYesterday, paid, unassigned, paidWithoutMentor] =
    await Promise.all([
      db.lead.count({
        where: { createdAt: { gte: yesterdayStart, lt: todayStart } },
      }),
      db.order.aggregate({
        where: {
          status: { in: [...SOLD_STATUSES] },
          paidAt: { gte: yesterdayStart, lt: todayStart },
        },
        _sum: { amountPaise: true, refundedPaise: true },
        _count: true,
      }),
      db.lead.count({ where: { archivedAt: null, assignedPartnerId: null } }),
      db.lead.count({
        where: {
          archivedAt: null,
          assignedPartnerId: null,
          orders: { some: { status: { in: [...SOLD_STATUSES] } } },
        },
      }),
    ]);

  const team = (process.env.LEAD_ALERT_EMAIL ?? "")
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
  const adminEmail = adminDigestEmail(
    {
      day,
      leadsYesterday,
      paidYesterday: paid._count,
      collectedYesterday: formatRupees(
        paiseToRupees(
          (paid._sum.amountPaise ?? 0) - (paid._sum.refundedPaise ?? 0),
        ),
      ),
      unassigned,
      paidWithoutMentor,
      overdueFollowUps: overdueTotal,
      notCalled: notCalledTotal,
    },
    `${base}/admin/dashboard`,
  );
  if (team.length === 0) {
    console.info(`[daily summary — email not configured]\n${adminEmail.text}`);
  }
  for (const to of team) await sendEmail({ to, ...adminEmail });

  const summary = {
    partnerEmails,
    adminEmails: team.length,
    overdueFollowUps: overdueTotal,
    notCalled: notCalledTotal,
  };
  await db.scheduledRun.update({
    where: { job_day: { job: "daily-digest", day } },
    data: { summary, finishedAt: new Date() },
  });
  return { status: "sent", day, partnerEmails, adminEmails: team.length };
}
