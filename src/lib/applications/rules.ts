/**
 * Admission applications (DASH-02 "My Applications"): the statuses, their
 * words in the panels, and the form a mentor fills in. Pure, so it is
 * unit-tested and shared by the panels and the server.
 */
import { z } from "@/lib/zod";

export const APPLICATION_STATUSES = [
  "shortlisted",
  "applied",
  "offer_received",
  "admitted",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export function isApplicationStatus(
  value: unknown,
): value is ApplicationStatus {
  return (
    typeof value === "string" &&
    APPLICATION_STATUSES.includes(value as ApplicationStatus)
  );
}

/** What each status is called in the panels. Staff pages are English only. */
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  shortlisted: "Shortlisted",
  applied: "Applied",
  offer_received: "Offer received",
  admitted: "Admitted",
  rejected: "Not selected",
  withdrawn: "Withdrawn",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const optionalText = (max: number) =>
  z
    .preprocess(
      (value) => (typeof value === "string" ? value.trim() : ""),
      z.string().max(max, "tooLong"),
    )
    .transform((value) => (value === "" ? null : value));

const applicationSchema = z.object({
  universityId: z.string().regex(UUID, "university"),
  courseText: optionalText(100),
  status: z.enum(APPLICATION_STATUSES, "status"),
  note: optionalText(500),
});

export type ApplicationValues = z.output<typeof applicationSchema>;

export type ApplicationError = "university" | "status" | "tooLong";

/** A new application, or the changes to one; never throws. */
export function parseApplication(
  input: Record<string, unknown>,
):
  | { ok: true; values: ApplicationValues }
  | { ok: false; error: ApplicationError } {
  const result = applicationSchema.safeParse(input);
  if (result.success) return { ok: true, values: result.data };
  const message = result.error.issues[0]?.message;
  return {
    ok: false,
    error:
      message === "university" || message === "status" ? message : "tooLong",
  };
}

/** The history line on the lead: "Application: KIIT, B.Tech CSE: Applied". */
export function applicationHistoryNote(
  universityName: string,
  courseText: string | null,
  status: ApplicationStatus,
  isNew: boolean,
): string {
  const what = courseText ? `${universityName}, ${courseText}` : universityName;
  return `${isNew ? "Application added" : "Application updated"}: ${what}: ${APPLICATION_STATUS_LABELS[status]}`;
}
