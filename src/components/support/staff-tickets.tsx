import type { Route } from "next";
import Link from "next/link";

import {
  CloseButton,
  ReplyForm,
  ThreadView,
} from "@/components/support/ticket-parts";
import { Badge } from "@/components/ui/badge";
import { TICKET_STATUS_LABELS } from "@/lib/support/rules";
import type { TicketSummary, TicketThread } from "@/lib/support/tickets";

/**
 * Students' questions in the admin and partner panels (English, like the
 * panels). The same list and thread for both; who sees which questions is
 * decided in lib/support/tickets.ts.
 */

const when = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const TONES = { open: "amber", answered: "green", closed: "gray" } as const;

export function StaffTicketList({
  tickets,
  base,
  empty,
}: {
  tickets: TicketSummary[];
  base: "/admin/support" | "/partner/questions";
  empty: string;
}) {
  if (tickets.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
        {empty}
      </div>
    );
  }
  return (
    <ul aria-label="Questions" className="grid gap-2">
      {tickets.map((ticket) => (
        <li key={ticket.code}>
          <Link
            href={`${base}/${ticket.code}` as Route}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 hover:bg-primary-50"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-ink">
                {ticket.subject}
              </span>
              <span className="block text-sm text-gray-500">
                {ticket.code} · {ticket.studentName}
                {ticket.leadCode && ` (${ticket.leadCode})`} ·{" "}
                {when.format(ticket.lastMessageAt)} · {ticket.messages}{" "}
                {ticket.messages === 1 ? "message" : "messages"}
              </span>
            </span>
            <Badge tone={TONES[ticket.status]}>
              {TICKET_STATUS_LABELS[ticket.status]}
            </Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function StaffTicketDetail({
  ticket,
  base,
}: {
  ticket: TicketThread;
  base: "/admin/support" | "/partner/questions";
}) {
  const closed = ticket.status === "closed";
  return (
    <div className="grid max-w-3xl gap-4">
      <Link
        href={base as Route}
        className="text-sm text-primary-700 hover:underline"
      >
        ← All questions
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{ticket.subject}</h1>
          <p className="mt-1 text-sm text-gray-600">
            {ticket.code} · {ticket.studentName}
            {ticket.leadCode && (
              <>
                {" "}
                ·{" "}
                {base === "/admin/support" ? (
                  <Link
                    href={`/admin/leads/${ticket.leadCode}` as Route}
                    className="text-primary-700 hover:underline"
                  >
                    {ticket.leadCode}
                  </Link>
                ) : (
                  ticket.leadCode
                )}
              </>
            )}{" "}
            ·{" "}
            <Badge tone={TONES[ticket.status]}>
              {TICKET_STATUS_LABELS[ticket.status]}
            </Badge>
          </p>
        </div>
        <CloseButton
          code={ticket.code}
          closed={closed}
          words={{ close: "Close question", reopen: "Open again" }}
        />
      </div>
      <ThreadView
        label="Conversation"
        readerIsStudent={false}
        messages={ticket.thread.map((message) => ({
          id: message.id,
          authorName: message.authorName,
          fromStudent: message.fromStudent,
          when: when.format(message.createdAt),
          body: message.body,
        }))}
      />
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <ReplyForm
          code={ticket.code}
          words={{
            label: "Your answer (the student sees it, with your name)",
            send: "Send answer",
            sent: "Sent.",
            errors: {
              message: "Write an answer (up to 2,000 characters).",
              tooMany: "Too many messages just now. Try again shortly.",
              signIn: "Please sign in again.",
              notFound: "This question is no longer yours to answer.",
            },
          }}
        />
      </div>
    </div>
  );
}
