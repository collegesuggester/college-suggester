/**
 * A partner's payment link (Phase 2: "Send payment link", sale credited to
 * the partner): /checkout/<plan>?ref=PT-007. Pure, so the rules are tested.
 */

/** "PT-007", "pt-7" → "PT-007"; anything else → null. */
export function readPartnerRef(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^PT-?0*(\d{1,6})$/i.exec(value.trim());
  const digits = match?.[1];
  return digits ? `PT-${digits.padStart(3, "0")}` : null;
}

/** The link a partner shares for one plan. */
export function paymentLinkPath(planSlug: string, partnerCode: string): string {
  return `/checkout/${planSlug}?ref=${partnerCode}`;
}

/**
 * Who a sale is credited to. The partner whose link was used gets it only
 * when the student is theirs, or has no partner yet (then the student
 * becomes theirs too). A student already with another partner is never
 * moved by a link (LEAD-05): the sale and the student stay where they are.
 */
export function creditDecision(input: {
  linkPartnerId: string | null;
  assignedPartnerId: string | null;
}): { creditedPartnerId: string | null; assignToLinkPartner: boolean } {
  const { linkPartnerId, assignedPartnerId } = input;
  if (!linkPartnerId) {
    return { creditedPartnerId: null, assignToLinkPartner: false };
  }
  if (assignedPartnerId === null) {
    return { creditedPartnerId: linkPartnerId, assignToLinkPartner: true };
  }
  return {
    creditedPartnerId:
      assignedPartnerId === linkPartnerId ? linkPartnerId : null,
    assignToLinkPartner: false,
  };
}
