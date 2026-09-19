"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import type { AdminScholarship } from "@/lib/catalogue/admin-university-extras";
import {
  deleteScholarship,
  type ExtraState,
  saveScholarship,
} from "@/lib/catalogue/university-extras-actions";

import {
  Field,
  type FieldInputProps,
  inputClasses,
  textareaClasses,
} from "../../../form-parts";
import { DeleteItem, FormMessage, MoveItem } from "../extras-parts";

function ScholarshipForm({
  universityId,
  scholarship,
  onDone,
}: {
  universityId: string;
  scholarship: AdminScholarship | null;
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState<ExtraState, FormData>(
    saveScholarship,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(
    formRef,
    state,
    (result) => scholarship === null && result.status === "saved",
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};
  const prefix = `scholarship-${scholarship?.id ?? "new"}`;

  const text = (props: FieldInputProps) => (
    <input type="text" className={inputClasses} {...props} />
  );
  const lines = (props: FieldInputProps) => (
    <textarea rows={2} className={textareaClasses} {...props} />
  );

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <input type="hidden" name="universityId" value={universityId} />
      {scholarship && <input type="hidden" name="id" value={scholarship.id} />}

      <Field
        name="name"
        idPrefix={prefix}
        label="Name"
        error={errors.name}
        defaultValue={scholarship?.name ?? ""}
        input={text}
      />
      <Field
        name="benefit"
        idPrefix={prefix}
        label="What it gives"
        hint="For example “50% off tuition in the first year”."
        error={errors.benefit}
        defaultValue={scholarship?.benefit ?? ""}
        input={text}
      />
      <Field
        name="criteria"
        idPrefix={prefix}
        label="Who can get it"
        hint="For example “90% or more in class 12”."
        error={errors.criteria}
        defaultValue={scholarship?.criteria ?? ""}
        input={lines}
        wide
      />
      <Field
        name="applicableCourses"
        idPrefix={prefix}
        label="Courses"
        hint="Blank if it applies to every course."
        error={errors.applicableCourses}
        defaultValue={scholarship?.applicableCourses ?? ""}
        input={text}
      />
      <Field
        name="sourceUrl"
        idPrefix={prefix}
        label="Source"
        hint="The university’s scholarship page."
        error={errors.sourceUrl}
        defaultValue={scholarship?.sourceUrl ?? ""}
        input={(props) => (
          <input type="url" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="howToApply"
        idPrefix={prefix}
        label="How to apply"
        error={errors.howToApply}
        defaultValue={scholarship?.howToApply ?? ""}
        input={lines}
        wide
      />

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          {scholarship ? "Save scholarship" : "Add scholarship"}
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

function ScholarshipRow({
  universityId,
  scholarship,
  first,
  last,
}: {
  universityId: string;
  scholarship: AdminScholarship;
  first: boolean;
  last: boolean;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium text-ink">{scholarship.name}</p>
          <p className="text-sm text-gray-600">
            {scholarship.benefit} · {scholarship.criteria}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <MoveItem
            universityId={universityId}
            id={scholarship.id}
            kind="scholarship"
            first={first}
            last={last}
            label={scholarship.name}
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
          <DeleteItem
            action={deleteScholarship}
            universityId={universityId}
            id={scholarship.id}
            what="this scholarship"
          />
        </div>
      </div>
      {editing && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <ScholarshipForm
            universityId={universityId}
            scholarship={scholarship}
            onDone={() => setEditing(false)}
          />
        </div>
      )}
    </li>
  );
}

/** Scholarships, in the order the website shows them. */
export function ScholarshipsEditor({
  universityId,
  scholarships,
}: {
  universityId: string;
  scholarships: AdminScholarship[];
}) {
  return (
    <div className="grid gap-5">
      {scholarships.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          No scholarships yet. Add only ones the university itself publishes.
        </p>
      ) : (
        <ul className="grid gap-2">
          {scholarships.map((scholarship, index) => (
            <ScholarshipRow
              key={scholarship.id}
              universityId={universityId}
              scholarship={scholarship}
              first={index === 0}
              last={index === scholarships.length - 1}
            />
          ))}
        </ul>
      )}

      <section
        aria-labelledby="add-scholarship"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h3
          id="add-scholarship"
          className="mb-3 font-heading font-semibold text-ink"
        >
          Add a scholarship
        </h3>
        <ScholarshipForm universityId={universityId} scholarship={null} />
      </section>
    </div>
  );
}
