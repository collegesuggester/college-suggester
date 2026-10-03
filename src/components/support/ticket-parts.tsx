"use client";

import { useActionState, useId, useRef } from "react";

import { useResetAfterSuccess } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { MAX_MESSAGE, MAX_SUBJECT } from "@/lib/support/rules";
import {
  askQuestion,
  replyToTicket,
  setTicketClosed,
  type TicketState,
} from "@/lib/support/ticket-actions";

/**
 * The parts of a question's page, shared by the student's area (in their
 * language) and the panels (English): every word comes in as a prop.
 */

export type ThreadMessage = {
  id: string;
  authorName: string;
  fromStudent: boolean;
  /** Formatted already, in the reader's language. */
  when: string;
  body: string;
};

/** The conversation, oldest first; the reader's own side on the right. */
export function ThreadView({
  messages,
  readerIsStudent,
  label,
}: {
  messages: ThreadMessage[];
  readerIsStudent: boolean;
  label: string;
}) {
  return (
    <ol aria-label={label} className="grid gap-3">
      {messages.map((message) => {
        const mine = message.fromStudent === readerIsStudent;
        return (
          <li
            key={message.id}
            className={cn(
              "max-w-[85%] rounded-2xl px-4 py-3 text-[15px]",
              mine
                ? "justify-self-end bg-primary-50 text-ink"
                : "justify-self-start border border-gray-200 bg-white text-ink",
            )}
          >
            <p className="text-xs font-semibold text-gray-600">
              {message.authorName} · {message.when}
            </p>
            <p className="mt-1 break-words whitespace-pre-line">
              {message.body}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

const fieldClasses =
  "mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base focus:border-primary-500";

export type FormWords = {
  label: string;
  send: string;
  sent: string;
  errors: Record<string, string>;
};

/** A reply at the bottom of the thread. */
export function ReplyForm({ code, words }: { code: string; words: FormWords }) {
  const id = useId();
  const [state, action, pending] = useActionState<TicketState, FormData>(
    replyToTicket,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (s) => s.status === "sent");
  return (
    <form ref={formRef} action={action} className="grid gap-3">
      <input type="hidden" name="code" value={code} />
      <label
        htmlFor={`${id}-message`}
        className="block text-sm font-medium text-gray-700"
      >
        {words.label}
      </label>
      <textarea
        id={`${id}-message`}
        name="message"
        required
        rows={4}
        maxLength={MAX_MESSAGE}
        className={fieldClasses}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          {words.send}
        </Button>
        {state.status === "sent" && (
          <span role="status" className="text-sm text-green-700">
            {words.sent}
          </span>
        )}
        {state.status === "error" && (
          <span role="alert" className="text-sm text-red-700">
            {words.errors[state.reason]}
          </span>
        )}
      </div>
    </form>
  );
}

/** Close the question, or open it again. */
export function CloseButton({
  code,
  closed,
  words,
}: {
  code: string;
  closed: boolean;
  words: { close: string; reopen: string };
}) {
  const [, action, pending] = useActionState<TicketState, FormData>(
    setTicketClosed,
    { status: "idle" },
  );
  return (
    <form action={action}>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="close" value={String(!closed)} />
      <Button type="submit" variant="outline" size="sm" loading={pending}>
        {closed ? words.reopen : words.close}
      </Button>
    </form>
  );
}

/** A student asks a new question. */
export function AskQuestionForm({
  locale,
  words,
}: {
  locale: string;
  words: FormWords & { subject: string };
}) {
  const id = useId();
  const [state, action, pending] = useActionState<TicketState, FormData>(
    askQuestion,
    { status: "idle" },
  );
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="locale" value={locale} />
      <div>
        <label
          htmlFor={`${id}-subject`}
          className="block text-sm font-medium text-gray-700"
        >
          {words.subject}
        </label>
        <input
          id={`${id}-subject`}
          name="subject"
          required
          maxLength={MAX_SUBJECT}
          className={fieldClasses}
        />
      </div>
      <div>
        <label
          htmlFor={`${id}-message`}
          className="block text-sm font-medium text-gray-700"
        >
          {words.label}
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          required
          rows={4}
          maxLength={MAX_MESSAGE}
          className={fieldClasses}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="gold" loading={pending}>
          {words.send}
        </Button>
        {state.status === "error" && (
          <span role="alert" className="text-sm text-red-700">
            {words.errors[state.reason]}
          </span>
        )}
      </div>
    </form>
  );
}
