"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type ContentItemState,
  deleteFaq,
  moveFaq,
  saveFaq,
  setFaqVisible,
} from "@/lib/content/faq-testimonial-actions";

import { Field, inputClasses } from "../../form-parts";
import { ItemToolbar, Message } from "../item-parts";

export type AdminFaq = {
  id: string;
  question: string;
  answer: string;
  visible: boolean;
};

function FaqForm({
  faq,
  onDone,
}: {
  faq: AdminFaq | null;
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState<
    ContentItemState,
    FormData
  >(saveFaq, { status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  // A new question clears the form for the next one; an edit keeps its words.
  useResetAfterSuccess(
    formRef,
    state,
    (result) => faq === null && result.status === "saved",
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};
  const prefix = `faq-${faq?.id ?? "new"}`;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-3"
    >
      {faq && <input type="hidden" name="id" value={faq.id} />}
      <Field
        name="question"
        idPrefix={prefix}
        label="Question"
        error={errors.question}
        defaultValue={faq?.question ?? ""}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="answer"
        idPrefix={prefix}
        label="Answer"
        error={errors.answer}
        defaultValue={faq?.answer ?? ""}
        input={(props) => (
          <textarea
            rows={4}
            className={`${inputClasses} h-auto py-2`}
            {...props}
          />
        )}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          {faq ? "Save question" : "Add question"}
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Close
          </Button>
        )}
        <Message state={state} />
      </div>
    </form>
  );
}

function FaqRow({
  faq,
  first,
  last,
}: {
  faq: AdminFaq;
  first: boolean;
  last: boolean;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-ink">
            {faq.question}{" "}
            {faq.visible ? (
              <Badge tone="green">Shown</Badge>
            ) : (
              <Badge tone="gray">Hidden</Badge>
            )}
          </p>
          <p className="mt-1 line-clamp-2 text-sm text-gray-600">
            {faq.answer}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={editing}
            onClick={() => setEditing((open) => !open)}
          >
            {editing ? "Close" : "Edit"}
          </Button>
          <ItemToolbar
            id={faq.id}
            label={faq.question}
            noun="question"
            visible={faq.visible}
            first={first}
            last={last}
            moveAction={moveFaq}
            visibleAction={setFaqVisible}
            deleteAction={deleteFaq}
          />
        </div>
      </div>
      {editing && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <FaqForm faq={faq} onDone={() => setEditing(false)} />
        </div>
      )}
    </li>
  );
}

export function FaqsEditor({ faqs }: { faqs: AdminFaq[] }) {
  return (
    <div className="grid gap-5">
      {faqs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          No questions yet. The homepage leaves the section out until there is
          at least one.
        </p>
      ) : (
        <ul className="grid gap-2">
          {faqs.map((faq, index) => (
            <FaqRow
              key={faq.id}
              faq={faq}
              first={index === 0}
              last={index === faqs.length - 1}
            />
          ))}
        </ul>
      )}
      <section
        aria-labelledby="add-faq"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h2 id="add-faq" className="mb-3 font-heading font-semibold text-ink">
          Add a question
        </h2>
        <FaqForm faq={null} />
      </section>
    </div>
  );
}
