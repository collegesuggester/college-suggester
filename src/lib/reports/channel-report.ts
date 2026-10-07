import "server-only";

import { todayInIndia } from "@/lib/catalogue/university-schema";
import { db } from "@/lib/db";
import { SOLD_STATUSES } from "@/lib/payments/refund-rules";

import { buildChannelReport, type ChannelReport } from "./channel-performance";
import type { ReportPeriod } from "./partner-performance";

/** Leads and money by first-touch channel and campaign (admin only). */
export async function getChannelReport(
  days: ReportPeriod,
): Promise<ChannelReport & { from: Date }> {
  const todayStart = new Date(`${todayInIndia()}T00:00:00+05:30`);
  const from = new Date(
    todayStart.getTime() - (days - 1) * 24 * 60 * 60 * 1000,
  );

  const [leads, payments] = await Promise.all([
    db.lead.findMany({
      where: { createdAt: { gte: from } },
      select: {
        sourceChannel: true,
        campaign: true,
        utmCampaign: true,
        orders: {
          where: { status: { in: [...SOLD_STATUSES] } },
          take: 1,
          select: { id: true },
        },
      },
    }),
    db.order.findMany({
      where: { status: { in: [...SOLD_STATUSES] }, paidAt: { gte: from } },
      select: {
        amountPaise: true,
        refundedPaise: true,
        lead: {
          select: { sourceChannel: true, campaign: true, utmCampaign: true },
        },
      },
    }),
  ]);

  return {
    from,
    ...buildChannelReport(
      leads.map((lead) => ({
        channel: lead.sourceChannel,
        campaign: lead.campaign ?? lead.utmCampaign,
        paid: lead.orders.length > 0,
      })),
      payments.map((payment) => ({
        channel: payment.lead.sourceChannel,
        campaign: payment.lead.campaign ?? payment.lead.utmCampaign,
        // What was kept: a partial refund comes off.
        amountPaise: payment.amountPaise - payment.refundedPaise,
      })),
    ),
  };
}
