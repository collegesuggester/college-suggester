/**
 * What an admin may do to take a lead out of view, and to a partner account
 * that is no longer wanted (LEAD, PRT-10, ADM-09, DPDP). Pure, so every rule
 * is unit-tested.
 *
 * The client's principle is that business data is never lost by accident, so
 * there are four different things, from gentlest to hardest:
 *
 * - **Archive**: hidden from the inbox and from the partner, kept in full,
 *   and can be restored.
 * - **Erase**: a student's own request under DPDP. The name, number, email
 *   and typed remarks are removed for good; the statistics (source, course,
 *   dates, who had them) stay. Cannot be undone.
 * - **Delete as spam**: for junk that never reached a partner. The lead and
 *   its history are removed for good. A lead a partner has ever held is
 *   never deleted, only archived or erased.
 * - **Delete a partner**: only for an account that was never used.
 */

export type LeadRemovalFacts = {
  archived: boolean;
  anonymised: boolean;
  /** A partner holds it now, or held it at any time. */
  everAssigned: boolean;
};

export type LeadRemovalOptions = {
  archive: boolean;
  restore: boolean;
  erase: boolean;
  deleteAsSpam: boolean;
};

export function leadRemovalOptions(lead: LeadRemovalFacts): LeadRemovalOptions {
  return {
    archive: !lead.archived,
    // An erased lead has nothing left to bring back.
    restore: lead.archived && !lead.anonymised,
    erase: !lead.anonymised,
    deleteAsSpam: !lead.everAssigned,
  };
}

/** Why a lead can't be deleted as spam, or null when it can. */
export function spamDeleteBlocker(lead: LeadRemovalFacts): string | null {
  return lead.everAssigned
    ? "A partner has held this student, so it can't be deleted. Archive it, or erase the student's details."
    : null;
}

export type PartnerUseFacts = {
  assignedLeads: number;
  addedLeads: number;
  assignmentHistory: number;
  contactTaps: number;
  everSignedIn: boolean;
};

/** Why a partner account can't be deleted, or null when it never did anything. */
export function partnerDeleteBlocker(facts: PartnerUseFacts): string | null {
  if (facts.assignedLeads > 0) {
    return "They still hold leads. Move them to another partner first.";
  }
  if (
    facts.addedLeads > 0 ||
    facts.assignmentHistory > 0 ||
    facts.contactTaps > 0
  ) {
    return "They have worked on leads, so the account is part of the record. Suspend it instead.";
  }
  if (facts.everSignedIn) {
    return "They have signed in, so the account is part of the record. Suspend it instead.";
  }
  return null;
}

/** The fields an erase clears, and the placeholder name the lead keeps. */
export const ERASED_NAME = "Erased at the student's request";
