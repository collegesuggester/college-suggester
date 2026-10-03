import "server-only";

import { db } from "@/lib/db";

import { creditDecision, readPartnerRef } from "./partner-link";

/**
 * Applies a partner's payment link to a lead (see partner-link.ts for the
 * rule). Returns the partner to credit the order to, or null. A student with
 * no partner yet becomes the link partner's, exactly as if the admin had
 * assigned them, with the same history lines; the update only happens if
 * nobody else got there first.
 */
export async function applyPartnerLink(
  leadId: string,
  ref: unknown,
): Promise<string | null> {
  const code = readPartnerRef(ref);
  if (!code) return null;

  const partner = await db.partnerProfile.findUnique({
    where: { code },
    select: { userId: true, user: { select: { status: true } } },
  });
  // A suspended partner's old links credit nobody.
  if (!partner || partner.user.status !== "active") return null;

  return db.$transaction(async (tx) => {
    const lead = await tx.lead.findUniqueOrThrow({
      where: { id: leadId },
      select: { assignedPartnerId: true },
    });
    const decision = creditDecision({
      linkPartnerId: partner.userId,
      assignedPartnerId: lead.assignedPartnerId,
    });
    if (!decision.assignToLinkPartner) return decision.creditedPartnerId;

    const now = new Date();
    const claimed = await tx.lead.updateMany({
      where: { id: leadId, assignedPartnerId: null },
      data: {
        assignedPartnerId: partner.userId,
        assignedAt: now,
        partnerSeenAt: null,
      },
    });
    if (claimed.count === 0) return null; // assigned meanwhile: leave it be
    await tx.leadAssignment.create({
      data: {
        leadId,
        partnerId: partner.userId,
        assignedById: partner.userId,
        assignedAt: now,
        reason: "Student used this partner's payment link",
      },
    });
    await tx.leadActivity.create({
      data: {
        leadId,
        actorUserId: partner.userId,
        type: "assigned",
        note: `Assigned to ${code}: the student used their payment link`,
      },
    });
    return partner.userId;
  });
}
