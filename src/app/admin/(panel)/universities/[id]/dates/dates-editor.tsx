"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminDate } from "@/lib/catalogue/admin-university-extras";
import {
  deleteImportantDate,
  type ExtraState,
  saveImportantDate,
} from "@/lib/catalogue/university-extras-actions";
import {
  DATE_EVENT_LABELS,
  DATE_EVENTS,
} from "@/lib/catalogue/university-extras-schema";

import { Field, inputClasses } from "../../../form-parts";
import { DeleteItem, FormMessage } from "../extras-parts";

type CourseOption = { value: string; label: string };

const dayFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function DateForm({
  universityId,
  date,
  courses,
  onDone,
}: {
  universityId: string;
  date: AdminDate | null;
  courses: CourseOption[];
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState<ExtraState, FormData>(
    saveImportantDate,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  // A new date clears the form for the next one; an edit keeps its values.
  useResetAfterSuccess(
    formRef,
    state,
    (result) => date === null && result.status === "saved",
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};
  const prefix = `date-${date?.id ?? "new"}`;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <input type="hidden" name="universityId" value={universityId} />
      {date && <input type="hidden" name="id" value={date.id} />}

      <Field
        name="event"
        idPrefix={prefix}
        label="What happens"
        error={errors.event}
        defaultValue={date?.event ?? ""}
        input={(props) => (
          <select className={inputClasses} {...props}>
            <option value="">Choose…</option>
            {DATE_EVENTS.map((event) => (
              <option key={event} value={event}>
                {DATE_EVENT_LABELS[event]}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="date"
        idPrefix={prefix}
        label="Date"
        error={errors.date}
        defaultValue={date?.date ?? ""}
        input={(props) => (
          <input type="date" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="universityCourseId"
        idPrefix={prefix}
        label="Applies to"
        error={errors.universityCourseId}
        defaultValue={date?.universityCourseId ?? ""}
        input={(props) => (
          <select className={inputClasses} {...props}>
            <option value="">Every course</option>
            {courses.map((course) => (
              <option key={course.value} value={course.value}>
                {course.label}
              </option>
            ))}
          </select>
        )}
      />
      <div className="flex items-end">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-700">
          <input
            type="checkbox"
            name="isTentative"
            defaultChecked={date?.isTentative ?? false}
            className="size-5"
          />
          Tentative (not announced yet)
        </label>
      </div>
      <Field
        name="notes"
        idPrefix={prefix}
        label="Notes"
        hint="Shown next to the date, for example “Online form only”."
        error={errors.notes}
        defaultValue={date?.notes ?? ""}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="sourceUrl"
        idPrefix={prefix}
        label="Source"
        hint="Where the date was announced."
        error={errors.sourceUrl}
        defaultValue={date?.sourceUrl ?? ""}
        input={(props) => (
          <input type="url" className={inputClasses} {...props} />
        )}
      />

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          {date ? "Save date" : "Add date"}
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

function DateRow({
  universityId,
  date,
  courses,
}: {
  universityId: string;
  date: AdminDate;
  courses: CourseOption[];
}) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-ink">
            {DATE_EVENT_LABELS[date.event]}
            {date.isTentative && (
              <span className="ms-2 align-middle">
                <Badge tone="amber">Tentative</Badge>
              </span>
            )}
          </p>
          <p className="text-sm text-gray-600">
            {dayFormat.format(new Date(`${date.date}T00:00:00Z`))}
            {" · "}
            {date.courseLabel ?? "Every course"}
            {date.notes && ` · ${date.notes}`}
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
            action={deleteImportantDate}
            universityId={universityId}
            id={date.id}
            what="this date"
          />
        </div>
      </div>
      {editing && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <DateForm
            universityId={universityId}
            date={date}
            courses={courses}
            onDone={() => setEditing(false)}
          />
        </div>
      )}
    </li>
  );
}

/** Important dates, soonest first, as students will see them. */
export function DatesEditor({
  universityId,
  dates,
  courses,
}: {
  universityId: string;
  dates: AdminDate[];
  courses: CourseOption[];
}) {
  return (
    <div className="grid gap-5">
      {dates.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
          No dates yet. Add the ones students ask about most: when applications
          open, the last date to apply, the entrance exam.
        </p>
      ) : (
        <ul className="grid gap-2">
          {dates.map((date) => (
            <DateRow
              key={date.id}
              universityId={universityId}
              date={date}
              courses={courses}
            />
          ))}
        </ul>
      )}

      <section
        aria-labelledby="add-date"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h3 id="add-date" className="mb-3 font-heading font-semibold text-ink">
          Add a date
        </h3>
        <DateForm universityId={universityId} date={null} courses={courses} />
      </section>
    </div>
  );
}
