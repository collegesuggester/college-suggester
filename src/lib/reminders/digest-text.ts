/**
 * The words of the morning reminder emails (Phase 3: "follow-up reminders,
 * daily digest to counsellors"). Pure, so the wording is tested; digest.ts
 * gathers the numbers and sends them. English, like the panels. Never a
 * phone number: the partner calls from their Lead Sheet.
 */

export type DigestLead = {
  code: string;
  name: string;
  /** The day it was due, "2026-10-01", for overdue ones. */
  due?: string;
};

export type PartnerDigest = {
  partnerName: string;
  dueToday: DigestLead[];
  overdue: DigestLead[];
  /** Given to them a day or more ago and still "New": nobody has called. */
  notCalled: DigestLead[];
  /** Not yet opened in their sheet. */
  unseen: number;
};

const LIST_LIMIT = 15;

function list(leads: DigestLead[]): string[] {
  const lines = leads
    .slice(0, LIST_LIMIT)
    .map(
      (lead) =>
        `- ${lead.code}: ${lead.name}${lead.due ? ` (due ${lead.due})` : ""}`,
    );
  if (leads.length > LIST_LIMIT) {
    lines.push(`- and ${leads.length - LIST_LIMIT} more`);
  }
  return lines;
}

/** The partner's morning email, or null when there is nothing to do. */
export function partnerDigestEmail(
  digest: PartnerDigest,
  sheetUrl: string,
): { subject: string; text: string } | null {
  const { dueToday, overdue, notCalled, unseen } = digest;
  const total = dueToday.length + overdue.length + notCalled.length;
  if (total === 0 && unseen === 0) return null;

  const parts: string[] = [];
  if (dueToday.length) parts.push(`${dueToday.length} to call today`);
  if (overdue.length) parts.push(`${overdue.length} overdue`);
  if (notCalled.length) parts.push(`${notCalled.length} not called yet`);
  if (unseen && !parts.length) parts.push(`${unseen} new`);

  const sections: string[] = [];
  if (dueToday.length) {
    sections.push("", "Follow-ups due today:", ...list(dueToday));
  }
  if (overdue.length) {
    sections.push("", "Overdue follow-ups:", ...list(overdue));
  }
  if (notCalled.length) {
    sections.push(
      "",
      "Given to you a day or more ago and not called yet:",
      ...list(notCalled),
    );
  }
  if (unseen) {
    sections.push(
      "",
      `${unseen} ${unseen === 1 ? "student is" : "students are"} marked NEW in your sheet: you haven't opened ${unseen === 1 ? "it" : "them"} yet.`,
    );
  }

  return {
    subject: `Today: ${parts.join(", ")}`,
    text: [
      `Good morning ${digest.partnerName},`,
      ...sections,
      "",
      "Open your Lead Sheet to call them:",
      sheetUrl,
      "",
      "Team College Suggester",
    ].join("\n"),
  };
}

export type AdminDigest = {
  day: string;
  leadsYesterday: number;
  paidYesterday: number;
  collectedYesterday: string;
  unassigned: number;
  paidWithoutMentor: number;
  overdueFollowUps: number;
  notCalled: number;
};

/** The admin team's morning summary. Always sent: "all quiet" is news too. */
export function adminDigestEmail(
  digest: AdminDigest,
  dashboardUrl: string,
): { subject: string; text: string } {
  const attention: string[] = [];
  if (digest.paidWithoutMentor) {
    attention.push(
      `- ${digest.paidWithoutMentor} paid ${digest.paidWithoutMentor === 1 ? "student has" : "students have"} no mentor yet: assign today`,
    );
  }
  if (digest.unassigned) {
    attention.push(`- ${digest.unassigned} leads not assigned to a partner`);
  }
  if (digest.notCalled) {
    attention.push(
      `- ${digest.notCalled} assigned leads not called after a day or more`,
    );
  }
  if (digest.overdueFollowUps) {
    attention.push(
      `- ${digest.overdueFollowUps} follow-ups overdue across partners`,
    );
  }
  return {
    subject: `College Suggester, ${digest.day}: ${digest.leadsYesterday} new leads, ${digest.paidYesterday} paid`,
    text: [
      `Yesterday: ${digest.leadsYesterday} new leads; ${digest.paidYesterday} plans paid, ${digest.collectedYesterday} collected.`,
      "",
      attention.length
        ? "Needs attention:"
        : "Nothing is waiting: all leads assigned and followed up.",
      ...attention,
      "",
      `Dashboard: ${dashboardUrl}`,
    ].join("\n"),
  };
}
