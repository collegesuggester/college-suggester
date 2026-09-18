"use client";

import { useActionState, useState, useRef } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  addOwnStudent,
  type AddStudentState,
} from "@/lib/partners/add-student-action";

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

/**
 * "+ Add Student" (PRT-15): a student the partner found themselves. The
 * student agreeing to be contacted is confirmed here, and recorded.
 */
export function AddStudentForm({ consentText }: { consentText: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<
    AddStudentState,
    FormData
  >(addOwnStudent, { status: "idle" });
  // Kept after a refusal (a mistyped number shouldn't cost the name);
  // emptied once a student is added, ready for the next.
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (result) => result.status === "added");

  if (!open) {
    return (
      <Button type="button" variant="cta" onClick={() => setOpen(true)}>
        + Add student
      </Button>
    );
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      className="grid gap-3 rounded-lg border border-gray-200 bg-white p-4"
    >
      <h2 className="font-semibold text-ink">Add a student you found</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="student-name"
          >
            Student&rsquo;s name
          </label>
          <input
            id="student-name"
            name="name"
            type="text"
            required
            className={fieldClasses}
          />
        </div>
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="student-phone"
          >
            Mobile number
          </label>
          <input
            id="student-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            required
            className={fieldClasses}
          />
        </div>
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="student-course"
          >
            Course <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            id="student-course"
            name="courseText"
            type="text"
            className={fieldClasses}
          />
        </div>
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="student-city"
          >
            City <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            id="student-city"
            name="cityText"
            type="text"
            className={fieldClasses}
          />
        </div>
      </div>

      <label className="flex gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          name="consent"
          required
          className="mt-1 size-4 shrink-0"
        />
        <span>{consentText}</span>
      </label>

      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {state.message}
        </p>
      )}
      {state.status === "added" && (
        <p role="status" className="text-sm text-green-800">
          Added as {state.code}. They&rsquo;re in your sheet below.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="cta" loading={pending}>
          Add student
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
