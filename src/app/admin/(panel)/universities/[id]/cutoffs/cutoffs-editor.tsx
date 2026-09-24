"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import type { AdminCutoff } from "@/lib/catalogue/admin-cutoffs";
import { deleteCutoff, saveCutoff } from "@/lib/catalogue/cutoff-actions";
import {
  CUTOFF_CATEGORIES,
  CUTOFF_CATEGORY_LABELS,
} from "@/lib/catalogue/cutoffs";
import type { ExtraState } from "@/lib/catalogue/university-extras-actions";

import { Field, inputClasses } from "../../../form-parts";
import { DeleteItem, FormMessage } from "../extras-parts";

type Option = { value: string; label: string };

const numberFormat = new Intl.NumberFormat("en-IN");

function CutoffForm({
  universityId,
  cutoff,
  courses,
  exams,
  onDone,
}: {
  universityId: string;
  cutoff: AdminCutoff | null;
  courses: Option[];
  exams: Option[];
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState<ExtraState, FormData>(
    saveCutoff,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  // A new cutoff clears the form for the next one; an edit keeps its values.
  useResetAfterSuccess(
    formRef,
    state,
    (result) => cutoff === null && result.status === "saved",
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};
  const prefix = `cutoff-${cutoff?.id ?? "new"}`;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <input type="hidden" name="universityId" value={universityId} />
      {cutoff && <input type="hidden" name="id" value={cutoff.id} />}

      <Field
        name="universityCourseId"
        idPrefix={prefix}
        label="Course"
        error={errors.universityCourseId}
        defaultValue={cutoff?.universityCourseId ?? ""}
        input={(props) => (
          <select className={inputClasses} {...props}>
            <option value="">Choose…</option>
            {courses.map((course) => (
              <option key={course.value} value={course.value}>
                {course.label}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="examSlug"
        idPrefix={prefix}
        label="Exam"
        error={errors.examSlug}
        defaultValue={cutoff?.examSlug ?? ""}
        input={(props) => (
          <select className={inputClasses} {...props}>
            <option value="">Choose…</option>
            {exams.map((exam) => (
              <option key={exam.value} value={exam.value}>
                {exam.label}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="year"
        idPrefix={prefix}
        label="Admission year"
        hint="The year of the counselling, for example 2025."
        error={errors.year}
        defaultValue={cutoff ? String(cutoff.year) : ""}
        input={(props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="category"
        idPrefix={prefix}
        label="Seat category"
        error={errors.category}
        defaultValue={cutoff?.category ?? "general"}
        input={(props) => (
          <select className={inputClasses} {...props}>
            {CUTOFF_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CUTOFF_CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="openingRank"
        idPrefix={prefix}
        label="Opening rank"
        hint="Optional."
        error={errors.openingRank}
        defaultValue={cutoff?.openingRank ? String(cutoff.openingRank) : ""}
        input={(props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="closingRank"
        idPrefix={prefix}
        label="Closing rank"
        hint="The last rank that got a seat."
        error={errors.closingRank}
        defaultValue={cutoff ? String(cutoff.closingRank) : ""}
        input={(props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <div className="sm:col-span-2">
        <Field
          name="sourceUrl"
          idPrefix={prefix}
          label="Source"
          hint="The official result page or PDF this rank was copied from. Required."
          error={errors.sourceUrl}
          defaultValue={cutoff?.sourceUrl ?? ""}
          input={(props) => (
            <input type="url" className={inputClasses} {...props} />
          )}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          {cutoff ? "Save cutoff" : "Add cutoff"}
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

function CutoffRow({
  universityId,
  cutoff,
  courses,
  exams,
}: {
  universityId: string;
  cutoff: AdminCutoff;
  courses: Option[];
  exams: Option[];
}) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-ink">
            {cutoff.courseLabel} · {cutoff.examName} {cutoff.year}
          </p>
          <p className="text-sm text-gray-600">
            {CUTOFF_CATEGORY_LABELS[cutoff.category]}
            {" · "}
            {cutoff.openingRank !== null &&
              `opening ${numberFormat.format(cutoff.openingRank)}, `}
            closing {numberFormat.format(cutoff.closingRank)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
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
            action={deleteCutoff}
            universityId={universityId}
            id={cutoff.id}
            what="this cutoff"
          />
        </div>
      </div>
      {editing && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <CutoffForm
            universityId={universityId}
            cutoff={cutoff}
            courses={courses}
            exams={exams}
            onDone={() => setEditing(false)}
          />
        </div>
      )}
    </li>
  );
}

/** Cutoffs, newest year first, as students will see them. */
export function CutoffsEditor({
  universityId,
  cutoffs,
  courses,
  exams,
}: {
  universityId: string;
  cutoffs: AdminCutoff[];
  courses: Option[];
  exams: Option[];
}) {
  return (
    <div className="grid gap-5">
      {cutoffs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          No cutoffs yet. Add last year&rsquo;s closing rank for the courses
          admitted through JEE Main or a state counselling.
        </p>
      ) : (
        <ul className="grid gap-2">
          {cutoffs.map((cutoff) => (
            <CutoffRow
              key={cutoff.id}
              universityId={universityId}
              cutoff={cutoff}
              courses={courses}
              exams={exams}
            />
          ))}
        </ul>
      )}

      <section
        aria-labelledby="add-cutoff"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h3
          id="add-cutoff"
          className="mb-3 font-heading font-semibold text-ink"
        >
          Add a cutoff
        </h3>
        <CutoffForm
          universityId={universityId}
          cutoff={null}
          courses={courses}
          exams={exams}
        />
      </section>
    </div>
  );
}
