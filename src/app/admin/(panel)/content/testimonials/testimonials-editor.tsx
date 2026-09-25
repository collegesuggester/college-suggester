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
  deleteTestimonial,
  moveTestimonial,
  saveTestimonial,
  setTestimonialVisible,
} from "@/lib/content/faq-testimonial-actions";

import { Field, inputClasses } from "../../form-parts";
import { ItemToolbar, Message } from "../item-parts";

export type AdminTestimonial = {
  id: string;
  studentName: string;
  course: string;
  quote: string;
  rating: string;
  consentOnFile: boolean;
  visible: boolean;
};

function TestimonialForm({
  item,
  onDone,
}: {
  item: AdminTestimonial | null;
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState<
    ContentItemState,
    FormData
  >(saveTestimonial, { status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(
    formRef,
    state,
    (result) => item === null && result.status === "saved",
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};
  const prefix = `testimonial-${item?.id ?? "new"}`;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-3 sm:grid-cols-2"
    >
      {item && <input type="hidden" name="id" value={item.id} />}
      <Field
        name="studentName"
        idPrefix={prefix}
        label="Student's name"
        error={errors.studentName}
        defaultValue={item?.studentName ?? ""}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="course"
        idPrefix={prefix}
        label="Course"
        hint="Optional, for example B.Tech CSE."
        error={errors.course}
        defaultValue={item?.course ?? ""}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="quote"
        idPrefix={prefix}
        label="What the student said"
        hint="Their own words, not edited to say more than they did."
        error={errors.quote}
        defaultValue={item?.quote ?? ""}
        wide
        input={(props) => (
          <textarea
            rows={3}
            className={`${inputClasses} h-auto py-2`}
            {...props}
          />
        )}
      />
      <Field
        name="rating"
        idPrefix={prefix}
        label="Rating (1 to 5)"
        hint="Optional."
        error={errors.rating}
        defaultValue={item?.rating ?? ""}
        input={(props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <div className="flex items-end">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-700">
          <input
            type="checkbox"
            name="consentOnFile"
            defaultChecked={item?.consentOnFile ?? false}
            className="size-5"
          />
          Consent on file: the student agreed to this being shown
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          {item ? "Save testimonial" : "Add testimonial"}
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

function TestimonialRow({
  item,
  first,
  last,
}: {
  item: AdminTestimonial;
  first: boolean;
  last: boolean;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-ink">
            {item.studentName}{" "}
            {item.visible ? (
              <Badge tone="green">Shown</Badge>
            ) : (
              <Badge tone="gray">Hidden</Badge>
            )}{" "}
            {!item.consentOnFile && <Badge tone="amber">No consent</Badge>}
          </p>
          <p className="mt-1 line-clamp-2 text-sm text-gray-600">
            “{item.quote}”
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
            id={item.id}
            label={item.studentName}
            noun="testimonial"
            visible={item.visible}
            first={first}
            last={last}
            moveAction={moveTestimonial}
            visibleAction={setTestimonialVisible}
            deleteAction={deleteTestimonial}
          />
        </div>
      </div>
      {editing && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <TestimonialForm item={item} onDone={() => setEditing(false)} />
        </div>
      )}
    </li>
  );
}

export function TestimonialsEditor({ items }: { items: AdminTestimonial[] }) {
  return (
    <div className="grid gap-5">
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          No testimonials yet. Add real ones as students agree to share them;
          the homepage leaves the section out until then.
        </p>
      ) : (
        <ul className="grid gap-2">
          {items.map((item, index) => (
            <TestimonialRow
              key={item.id}
              item={item}
              first={index === 0}
              last={index === items.length - 1}
            />
          ))}
        </ul>
      )}
      <section
        aria-labelledby="add-testimonial"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h2
          id="add-testimonial"
          className="mb-3 font-heading font-semibold text-ink"
        >
          Add a testimonial
        </h2>
        <TestimonialForm item={null} />
      </section>
    </div>
  );
}
