/**
 * How each partner is doing (Phase 3: partner performance report): leads
 * given, how many were called and how fast, follow-ups overdue, students
 * interested, plans sold and admissions. It tells the client who is putting
 * in the work, and the plans sold support the manual partner payments.
 *
 * Pure: the numbers are worked out from plain rows, so every rule is
 * tested; partner-report.ts reads the rows from the database.
 */

export type ReportPartner = {
  id: string;
  name: string;
  code: string | null;
  active: boolean;
};

export type ReportInput = {
  partners: ReportPartner[];
  /** Leads given to a partner within the period. */
  assignments: {
    leadId: string;
    partnerId: string;
    assignedAt: Date;
    status: string;
  }[];
  /** Call and WhatsApp taps within the period (PRT-16 logs every one). */
  contacts: { leadId: string; partnerId: string; at: Date }[];
  /** Every lead a partner holds now, for the "as of today" columns. */
  current: {
    partnerId: string;
    status: string;
    nextFollowUpAt: Date | null;
  }[];
  /** Paid orders credited to a partner within the period. */
  sales: { partnerId: string; amountPaise: number }[];
  /** Midnight today in India: a follow-up before it is overdue. */
  todayStart: Date;
};

export type PartnerRow = {
  partner: ReportPartner;
  /** In the period */
  assigned: number;
  contacted: number;
  notContacted: number;
  /** Hours from being given a lead to the first call or WhatsApp; null if none. */
  medianHoursToContact: number | null;
  plansSold: number;
  salesPaise: number;
  /** As of today */
  holding: number;
  overdueFollowUps: number;
  interested: number;
  admitted: number;
};

const FINISHED = new Set(["not_interested", "admission_completed"]);
const INTERESTED = new Set(["interested", "follow_up"]);

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const value =
    sorted.length % 2
      ? sorted[middle]!
      : (sorted[middle - 1]! + sorted[middle]!) / 2;
  return Math.round(value * 10) / 10;
}

export function buildPartnerReport(input: ReportInput): PartnerRow[] {
  const rows = input.partners.map((partner): PartnerRow => {
    const given = input.assignments.filter((a) => a.partnerId === partner.id);
    const hours: number[] = [];
    let contacted = 0;
    for (const assignment of given) {
      const first = input.contacts
        .filter(
          (c) =>
            c.partnerId === partner.id &&
            c.leadId === assignment.leadId &&
            c.at >= assignment.assignedAt,
        )
        .reduce<Date | null>(
          (earliest, c) => (!earliest || c.at < earliest ? c.at : earliest),
          null,
        );
      if (first) {
        contacted += 1;
        hours.push(
          (first.getTime() - assignment.assignedAt.getTime()) / 3_600_000,
        );
      } else if (assignment.status !== "new") {
        // Worked without a tap in the panel (called from their own phone).
        contacted += 1;
      }
    }
    const holding = input.current.filter((c) => c.partnerId === partner.id);
    const sold = input.sales.filter((s) => s.partnerId === partner.id);
    return {
      partner,
      assigned: given.length,
      contacted,
      notContacted: given.length - contacted,
      medianHoursToContact: median(hours),
      plansSold: sold.length,
      salesPaise: sold.reduce((sum, s) => sum + s.amountPaise, 0),
      holding: holding.length,
      overdueFollowUps: holding.filter(
        (c) =>
          !FINISHED.has(c.status) &&
          c.nextFollowUpAt !== null &&
          c.nextFollowUpAt < input.todayStart,
      ).length,
      interested: holding.filter((c) => INTERESTED.has(c.status)).length,
      admitted: holding.filter((c) => c.status === "admission_completed")
        .length,
    };
  });
  // Partners with something to show first; quiet suspended ones drop out.
  return rows
    .filter(
      (row) =>
        row.partner.active || row.assigned || row.holding || row.plansSold,
    )
    .sort(
      (a, b) =>
        b.assigned - a.assigned ||
        b.holding - a.holding ||
        a.partner.name.localeCompare(b.partner.name),
    );
}

/** "2.5 h", "3 days": time to first contact as people say it. */
export function formatHours(hours: number | null): string {
  if (hours === null) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours * 10) / 10} h`;
  return `${Math.round(hours / 24)} days`;
}

export const REPORT_PERIODS = [7, 30, 90] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export function readPeriod(value: unknown): ReportPeriod {
  const days = Number(Array.isArray(value) ? value[0] : value);
  return (REPORT_PERIODS as readonly number[]).includes(days)
    ? (days as ReportPeriod)
    : 30;
}
