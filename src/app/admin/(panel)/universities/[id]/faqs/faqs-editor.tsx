"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminFaq } from "@/lib/catalogue/admin-university-extras";
import {
  deleteFaq,
  type ExtraState,
  saveFaq,
  setFaqVisibility,
} from "@/lib/catalogue/university-extras-actions";

import { Field, inputClasses, textareaClasses } from "../../../form-parts";
import { DeleteItem, FormMessage, MoveItem } from "../extras-parts";

function FaqForm({
  universityId,
  faq,
  onDone,
}: {
  universityId: string;
  faq: AdminFaq | null;
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState<ExtraState, FormData>(
    saveFaq,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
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
      className="grid gap-4"
    >
      <input type="hidden" name="universityId" value={universityId} />
      {faq && <input type="hidden" name="id" value={faq.id} />}

      <Field
        name="question"
        idPrefix={prefix}
        label="Question"
        hint="As a student would ask it."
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
          <textarea rows={4} className={textareaClasses} {...props} />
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
        <FormMessage state={state} />
      </div>
    </form>
  );
}

function VisibilityToggle({
  universityId,
  faq,
}: {
  universityId: string;
  faq: AdminFaq;
}) {
  const [, formAction, pending] = useActionState<ExtraState, FormData>(
    setFaqVisibility,
    { status: "idle" },
  );
  return (
    <form action={formAction}>
      <input type="hidden" name="universityId" value={universityId} />
      <input type="hidden" name="id" value={faq.id} />
      <input
        type="hidden"
        name="visibility"
        value={faq.live ? "hidden" : "live"}
      />
      <Button type="submit" variant="ghost" size="sm" loading={pending}>
        {faq.live ? "Hide" : "Show"}
      </Button>
    </form>
  );
}

function FaqRow({
  universityId,
  faq,
  first,
  last,
}: {
  universityId: string;
  faq: AdminFaq;
  first: boolean;
  last: boolean;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">
            {faq.question}
            {!faq.live && (
              <span className="ms-2 align-middle">
                <Badge tone="amber">Hidden</Badge>
              </span>
            )}
          </p>
          <p className="line-clamp-2 text-sm text-gray-600">{faq.answer}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <MoveItem
            universityId={universityId}
            id={faq.id}
            kind="faq"
            first={first}
            last={last}
            label={faq.question}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={editing}
            onClick={() => setEditing((open) => !open)}
          >
            {editing ? "Close" : "Edit"}
          </Button>
          <VisibilityToggle universityId={universityId} faq={faq} />
          <DeleteItem
            action={deleteFaq}
            universityId={universityId}
            id={faq.id}
            what="this question"
          />
        </div>
      </div>
      {editing && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <FaqForm
            universityId={universityId}
            faq={faq}
            onDone={() => setEditing(false)}
          />
        </div>
      )}
    </li>
  );
}

/** FAQs, in the order the website shows them. */
export function FaqsEditor({
  universityId,
  faqs,
}: {
  universityId: string;
  faqs: AdminFaq[];
}) {
  return (
    <div className="grid gap-5">
      {faqs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          No questions yet. Add the ones counsellors hear most often about this
          university.
        </p>
      ) : (
        <ul className="grid gap-2">
          {faqs.map((faq, index) => (
            <FaqRow
              key={faq.id}
              universityId={universityId}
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
        <h3 id="add-faq" className="mb-3 font-heading font-semibold text-ink">
          Add a question
        </h3>
        <FaqForm universityId={universityId} faq={null} />
      </section>
    </div>
  );
}
