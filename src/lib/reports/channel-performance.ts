/**
 * Which channels bring students, and which bring paying ones (Phase 3:
 * "leads & revenue by Google / Instagram / Facebook / YouTube / Organic /
 * Referral"). Each lead keeps its first-touch channel and campaign (TRK-03),
 * so a payment is counted where the student first came from.
 *
 * Two different questions, kept apart so neither is misleading:
 * - Leads and conversion: of the leads that arrived in the period, how many
 *   have paid (at any time since).
 * - Revenue: money received in the period, by the channel of the student
 *   who paid it, whenever they first arrived.
 *
 * Pure, so the arithmetic is tested; channel-report.ts reads the rows.
 */

export type ChannelLead = {
  channel: string;
  campaign: string | null;
  /** Has at least one paid order. */
  paid: boolean;
};

export type ChannelPayment = {
  channel: string;
  campaign: string | null;
  amountPaise: number;
};

export type ChannelRow = {
  key: string;
  leads: number;
  paidLeads: number;
  /** paidLeads / leads, 0–100, one decimal; null with no leads. */
  conversion: number | null;
  revenuePaise: number;
  paymentsCount: number;
};

function rows(
  leads: ChannelLead[],
  payments: ChannelPayment[],
  keyOf: (item: { channel: string; campaign: string | null }) => string | null,
): ChannelRow[] {
  const byKey = new Map<string, ChannelRow>();
  const row = (key: string) => {
    let found = byKey.get(key);
    if (!found) {
      found = {
        key,
        leads: 0,
        paidLeads: 0,
        conversion: null,
        revenuePaise: 0,
        paymentsCount: 0,
      };
      byKey.set(key, found);
    }
    return found;
  };
  for (const lead of leads) {
    const key = keyOf(lead);
    if (key === null) continue;
    const r = row(key);
    r.leads += 1;
    if (lead.paid) r.paidLeads += 1;
  }
  for (const payment of payments) {
    const key = keyOf(payment);
    if (key === null) continue;
    const r = row(key);
    r.revenuePaise += payment.amountPaise;
    r.paymentsCount += 1;
  }
  for (const r of byKey.values()) {
    r.conversion = r.leads
      ? Math.round((r.paidLeads / r.leads) * 1000) / 10
      : null;
  }
  return [...byKey.values()].sort(
    (a, b) =>
      b.revenuePaise - a.revenuePaise ||
      b.leads - a.leads ||
      a.key.localeCompare(b.key),
  );
}

export type ChannelReport = {
  channels: ChannelRow[];
  /** Named campaigns only, the top ones. */
  campaigns: ChannelRow[];
  total: ChannelRow;
};

export const MAX_CAMPAIGNS = 15;

export function buildChannelReport(
  leads: ChannelLead[],
  payments: ChannelPayment[],
): ChannelReport {
  const [total] = rows(leads, payments, () => "total");
  return {
    channels: rows(leads, payments, (item) => item.channel),
    campaigns: rows(leads, payments, (item) =>
      item.campaign?.trim() ? item.campaign.trim() : null,
    ).slice(0, MAX_CAMPAIGNS),
    total: total ?? {
      key: "total",
      leads: 0,
      paidLeads: 0,
      conversion: null,
      revenuePaise: 0,
      paymentsCount: 0,
    },
  };
}
