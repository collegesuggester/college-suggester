/**
 * Where a lead has got to (LEAD-02).
 *
 * In its own module because the counsellor's form is a browser component and
 * needs this list, while everything that reads leads is server-only. Keeping
 * the list here means neither has to import the other's world.
 */
export const LEAD_STATUSES = [
  "new",
  "contacted",
  "interested",
  "follow_up",
  "subscription_purchased",
  "admission_processing",
  "admission_completed",
  "not_interested",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isLeadStatus(value: unknown): value is LeadStatus {
  return (
    typeof value === "string" && LEAD_STATUSES.includes(value as LeadStatus)
  );
}

/** What each status is called in the panel. Staff pages are English only. */
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  interested: "Interested",
  follow_up: "Follow up",
  subscription_purchased: "Paid",
  admission_processing: "Admission in progress",
  admission_completed: "Admitted",
  not_interested: "Not interested",
};
