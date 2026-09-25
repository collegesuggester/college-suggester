import "server-only";

import { cache } from "react";

import { todayInIndia } from "@/lib/catalogue/university-schema";
import { db } from "@/lib/db";

/**
 * The admin dashboard numbers (A1, ADM-01): what needs attention today.
 * "Today" is the Indian day, not UTC's. Archived leads are not counted.
 */

export type DashboardStats = {
  leadsTotal: number;
  leadsToday: number;
  leadsThisWeek: number;
  /** Nobody is working them yet. */
  unassigned: number;
  /** Assigned but still "New": no one has called. */
  untouched: number;
  applicationsPending: number;
  activePartners: number;
  tapsToday: number;
  tapsThisWeek: number;
  /** Last 30 days, most first. */
  bySource: { source: string; count: number }[];
};

/** Midnight in India for a "YYYY-MM-DD" day, as a moment in time. */
function indianMidnight(day: string): Date {
  return new Date(`${day}T00:00:00+05:30`);
}

export const getDashboardStats = cache(async (): Promise<DashboardStats> => {
  const today = indianMidnight(todayInIndia());
  const week = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
  const month = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000);
  const live = { archivedAt: null };

  const [
    leadsTotal,
    leadsToday,
    leadsThisWeek,
    unassigned,
    untouched,
    applicationsPending,
    activePartners,
    tapsToday,
    tapsThisWeek,
    sources,
  ] = await Promise.all([
    db.lead.count({ where: live }),
    db.lead.count({ where: { ...live, createdAt: { gte: today } } }),
    db.lead.count({ where: { ...live, createdAt: { gte: week } } }),
    db.lead.count({ where: { ...live, assignedPartnerId: null } }),
    db.lead.count({
      where: { ...live, status: "new", assignedPartnerId: { not: null } },
    }),
    db.partnerApplication.count({
      where: { status: { in: ["new", "on_hold"] } },
    }),
    db.user.count({ where: { role: "partner", status: "active" } }),
    db.leadContactEvent.count({ where: { createdAt: { gte: today } } }),
    db.leadContactEvent.count({ where: { createdAt: { gte: week } } }),
    db.lead.groupBy({
      by: ["sourceChannel"],
      where: { ...live, createdAt: { gte: month } },
      _count: { _all: true },
    }),
  ]);

  return {
    leadsTotal,
    leadsToday,
    leadsThisWeek,
    unassigned,
    untouched,
    applicationsPending,
    activePartners,
    tapsToday,
    tapsThisWeek,
    bySource: sources
      .map((row) => ({ source: row.sourceChannel, count: row._count._all }))
      .sort((a, b) => b.count - a.count),
  };
});
