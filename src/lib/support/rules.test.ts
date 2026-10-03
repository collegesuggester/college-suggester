import { describe, expect, it } from "vitest";

import {
  isTicketStatus,
  MAX_MESSAGE,
  parseQuestion,
  parseReply,
  statusAfterMessage,
  TICKET_STATUS_LABELS,
  TICKET_STATUSES,
} from "./rules";

describe("parseQuestion", () => {
  it("takes a subject and a message, tidied", () => {
    expect(
      parseQuestion({
        subject: "  Hostel fees at KIIT ",
        message: "Is the hostel fee\r\nincluded?  ",
      }),
    ).toEqual({
      ok: true,
      subject: "Hostel fees at KIIT",
      message: "Is the hostel fee\nincluded?",
    });
  });

  it("says which part is missing or too long", () => {
    expect(parseQuestion({ subject: "Hi", message: "Long enough" })).toEqual({
      ok: false,
      error: "subject",
    });
    expect(parseQuestion({ subject: "Fees", message: " " })).toEqual({
      ok: false,
      error: "message",
    });
    expect(
      parseQuestion({ subject: "Fees", message: "x".repeat(MAX_MESSAGE + 1) }),
    ).toEqual({ ok: false, error: "message" });
    expect(parseQuestion({})).toEqual({ ok: false, error: "subject" });
  });
});

describe("parseReply", () => {
  it("takes a reply, refuses an empty one", () => {
    expect(parseReply(" Yes, it is. ")).toEqual({
      ok: true,
      message: "Yes, it is.",
    });
    expect(parseReply("  ")).toEqual({ ok: false });
    expect(parseReply(null)).toEqual({ ok: false });
  });
});

describe("statuses", () => {
  it("open when the student writes, answered when anyone else does", () => {
    expect(statusAfterMessage(true)).toBe("open");
    expect(statusAfterMessage(false)).toBe("answered");
  });

  it("has a label for every status", () => {
    for (const status of TICKET_STATUSES) {
      expect(TICKET_STATUS_LABELS[status]).toBeTruthy();
      expect(isTicketStatus(status)).toBe(true);
    }
    expect(isTicketStatus("pending")).toBe(false);
  });
});
