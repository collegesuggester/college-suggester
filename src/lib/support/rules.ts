/**
 * Students' questions (Phase 3: messages / support tickets, R12, R13):
 * what a question and a reply may be, and how a question's status moves.
 * Pure, so every rule is tested.
 */
import { z } from "@/lib/zod";

export const TICKET_STATUSES = ["open", "answered", "closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export function isTicketStatus(value: unknown): value is TicketStatus {
  return (
    typeof value === "string" && TICKET_STATUSES.includes(value as TicketStatus)
  );
}

/** What the panels call each status. Staff pages are English only. */
export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Waiting for a reply",
  answered: "Answered",
  closed: "Closed",
};

export const MAX_SUBJECT = 120;
export const MAX_MESSAGE = 2000;

export type QuestionError = "subject" | "message";

const text = (min: number, max: number, error: QuestionError) =>
  z.preprocess(
    (value) =>
      typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "",
    z.string().min(min, error).max(max, error),
  );

export function parseQuestion(
  input: Record<string, unknown>,
):
  | { ok: true; subject: string; message: string }
  | { ok: false; error: QuestionError } {
  const result = z
    .object({
      subject: text(3, MAX_SUBJECT, "subject"),
      message: text(2, MAX_MESSAGE, "message"),
    })
    .safeParse(input);
  if (result.success) return { ok: true, ...result.data };
  return {
    ok: false,
    error:
      result.error.issues[0]?.message === "subject" ? "subject" : "message",
  };
}

export function parseReply(
  input: unknown,
): { ok: true; message: string } | { ok: false } {
  const result = text(2, MAX_MESSAGE, "message").safeParse(input);
  return result.success ? { ok: true, message: result.data } : { ok: false };
}

/**
 * A student writing means they are waiting for an answer; anyone else
 * writing (their mentor, the office) means it has been answered. Writing on
 * a closed question opens it again.
 */
export function statusAfterMessage(authorIsStudent: boolean): TicketStatus {
  return authorIsStudent ? "open" : "answered";
}
