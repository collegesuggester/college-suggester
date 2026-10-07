import "server-only";

import { todayInIndia } from "@/lib/catalogue/university-schema";
import { db } from "@/lib/db";
import { SOLD_STATUSES } from "@/lib/payments/refund-rules";

import {
  buildPartnerReport,
  type PartnerRow,
  type ReportPeriod,
} from "./partner-performance";

/** The partner performance report for the last `days` days (admin only). */
export async function getPartnerReport(days: ReportPeriod): Promise<{
  rows: PartnerRow[];
  from: Date;
}> {
  const todayStart = new Date(`${todayInIndia()}T00:00:00+05:30`);
  const from = new Date(
    todayStart.getTime() - (days - 1) * 24 * 60 * 60 * 1000,
  );

  const [partners, assignments, contacts, current, sales] = await Promise.all([
    db.user.findMany({
      where: { role: "partner" },
      select: {
        id: true,
        name: true,
        status: true,
        partnerProfile: { select: { code: true } },
      },
    }),
    db.leadAssignment.findMany({
      where: { assignedAt: { gte: from } },
      select: {
        leadId: true,
        partnerId: true,
        assignedAt: true,
        lead: { select: { status: true } },
      },
    }),
    db.leadContactEvent.findMany({
      where: { createdAt: { gte: from } },
      select: { leadId: true, partnerId: true, createdAt: true },
    }),
    db.lead.findMany({
      where: { archivedAt: null, assignedPartnerId: { not: null } },
      select: { assignedPartnerId: true, status: true, nextFollowUpAt: true },
    }),
    db.order.findMany({
      where: {
        status: { in: [...SOLD_STATUSES] },
        paidAt: { gte: from },
        creditedPartnerId: { not: null },
      },
      select: {
        creditedPartnerId: true,
        amountPaise: true,
        refundedPaise: true,
      },
    }),
  ]);

  return {
    from,
    rows: buildPartnerReport({
      partners: partners.map((p) => ({
        id: p.id,
        name: p.name,
        code: p.partnerProfile?.code ?? null,
        active: p.status === "active",
      })),
      assignments: assignments.map((a) => ({
        leadId: a.leadId,
        partnerId: a.partnerId,
        assignedAt: a.assignedAt,
        status: a.lead.status,
      })),
      contacts: contacts.map((c) => ({
        leadId: c.leadId,
        partnerId: c.partnerId,
        at: c.createdAt,
      })),
      current: current.map((c) => ({
        partnerId: c.assignedPartnerId!,
        status: c.status,
        nextFollowUpAt: c.nextFollowUpAt,
      })),
      sales: sales.map((s) => ({
        partnerId: s.creditedPartnerId!,
        amountPaise: s.amountPaise - s.refundedPaise,
      })),
      todayStart,
    }),
  };
}
