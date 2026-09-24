"use client";

import { type ReactNode, useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import type { CourseChoiceGroup } from "@/lib/catalogue/admin-university-courses";
import {
  saveUniversityCourse,
  type CourseFormState,
} from "@/lib/catalogue/university-course-actions";
import type { CourseFormValues } from "@/lib/catalogue/university-course-form-values";
import {
  DIRECT_ADMISSION,
  DIRECT_ADMISSION_LABELS,
  STUDY_MODE_LABELS,
  STUDY_MODES,
  type UniversityCourseField,
} from "@/lib/catalogue/university-course-schema";
import {
  ADMISSION_STATUS_LABELS,
  ADMISSION_STATUSES,
} from "@/lib/catalogue/university-schema";

import {
  Field,
  type FieldInputProps,
  inputClasses,
  Section,
  StickyActions,
  textareaClasses,
} from "../../../form-parts";

/**
 * A course at this university, with its fees ("Courses & Fees", ADM-02).
 * Keeps what was typed when the server says no (keepValuesOnSubmit).
 */
export function CourseForm({
  universityId,
  id,
  defaults,
  courseChoices,
  examChoices,
}: {
  universityId: string;
  id: string | null;
  defaults: CourseFormValues;
  courseChoices: CourseChoiceGroup[];
  examChoices: { value: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState<
    CourseFormState,
    FormData
  >(saveUniversityCourse, { status: "idle" });
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  function field(
    name: Exclude<UniversityCourseField, "exams">,
    label: string,
    input: (props: FieldInputProps) => ReactNode,
    options: { hint?: string; wide?: boolean } = {},
  ) {
    return (
      <Field
        name={name}
        idPrefix="course"
        label={label}
        error={errors[name]}
        defaultValue={defaults[name]}
        input={input}
        {...options}
      />
    );
  }

  const text = (props: FieldInputProps) => (
    <input type="text" className={inputClasses} {...props} />
  );
  const numeric = (props: FieldInputProps) => (
    <input
      type="text"
      inputMode="decimal"
      className={inputClasses}
      {...props}
    />
  );
  const date = (props: FieldInputProps) => (
    <input type="date" className={inputClasses} {...props} />
  );

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-5"
    >
      <input type="hidden" name="universityId" value={universityId} />
      {id && <input type="hidden" name="id" value={id} />}

      <Section title="The course">
        {field("courseSlug", "Course", (props) => (
          <select className={inputClasses} {...props}>
            <option value="">Choose…</option>
            {courseChoices.map((group) => (
              <optgroup key={group.category} label={group.category}>
                {group.courses.map((course) => (
                  <option key={course.value} value={course.value}>
                    {course.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        ))}
        {field("specialisation", "Specialisation", text, {
          hint: "Optional, for example “AI and ML”. The same course can be listed once per specialisation.",
        })}
        {field("durationYears", "Duration (years)", numeric, {
          hint: "In half years: 1, 1.5, 2…",
        })}
        {field("mode", "How it is taught", (props) => (
          <select className={inputClasses} {...props}>
            {STUDY_MODES.map((value) => (
              <option key={value} value={value}>
                {STUDY_MODE_LABELS[value]}
              </option>
            ))}
          </select>
        ))}
      </Section>

      <Section
        title="Fees"
        hint="In rupees. Written the Indian way is fine: 12,00,000."
      >
        {field("totalFee", "Total fee for the whole course (₹)", numeric, {
          hint: "Tuition only. This is what the fee filter and compare use.",
        })}
        {field("totalFeeMax", "Highest total fee (₹)", numeric, {
          hint: "Only when the university quotes a range, such as ₹22–25 L: put ₹22 L above and ₹25 L here.",
        })}
        <div className="flex items-end">
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-700">
            <input
              type="checkbox"
              name="feeIsStartingFrom"
              defaultChecked={defaults.feeIsStartingFrom === "on"}
              className="size-5"
            />
            Fee is “starting from” (shown as ₹16 L+)
          </label>
        </div>
        {field("feePerYear", "Fee per year (₹)", numeric)}
        {field("applicationFee", "Application fee (₹)", numeric)}
        {field(
          "feeNotes",
          "Fee notes",
          (props) => (
            <textarea rows={2} className={textareaClasses} {...props} />
          ),
          { hint: "For example “Hostel and exam fees extra”." },
        )}
      </Section>

      <Section
        title="Eligibility"
        hint="The percentage finder only matches courses that have a minimum percentage — it never guesses."
      >
        {field("minPercentGeneral", "Minimum % in class 12 (general)", numeric)}
        {field(
          "minPercentReserved",
          "Minimum % in class 12 (reserved)",
          numeric,
        )}
        {field("requiredSubjects", "Required subjects", text, {
          hint: "For example Physics, Chemistry, Maths.",
        })}
        {field("directAdmission", "Direct admission", (props) => (
          <select className={inputClasses} {...props}>
            {DIRECT_ADMISSION.map((value) => (
              <option key={value} value={value}>
                {DIRECT_ADMISSION_LABELS[value]}
              </option>
            ))}
          </select>
        ))}
        {field(
          "eligibilityText",
          "Eligibility in words",
          (props) => (
            <textarea rows={3} className={textareaClasses} {...props} />
          ),
          { wide: true },
        )}

        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium text-gray-700">
            Entrance exams accepted
          </legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {examChoices.map((exam) => (
              <label
                key={exam.value}
                className="flex min-h-11 items-center gap-2 text-sm text-gray-800"
              >
                <input
                  type="checkbox"
                  name="exams"
                  value={exam.value}
                  defaultChecked={defaults.exams.includes(exam.value)}
                  className="size-5"
                />
                {exam.label}
              </label>
            ))}
          </div>
          {errors.exams && (
            <p className="mt-1 text-sm text-red-700">{errors.exams}</p>
          )}
        </fieldset>
      </Section>

      <Section title="Admission and placements">
        {field("seats", "Seats", numeric)}
        {field("admissionStatus", "Admission status", (props) => (
          <select className={inputClasses} {...props}>
            <option value="">Same as the university</option>
            {ADMISSION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {ADMISSION_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        ))}
        {field("applicationLastDate", "Last date to apply", date)}
        {field("placementPercent", "Students placed (%)", numeric)}
        {field("averagePackageLpa", "Average package (LPA)", numeric)}
        <div className="flex items-end">
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-700">
            <input
              type="checkbox"
              name="isPopular"
              defaultChecked={defaults.isPopular === "on"}
              className="size-5"
            />
            Popular course (listed first)
          </label>
        </div>
      </Section>

      <Section
        title="Checking"
        hint="Fees change every year. A course only goes live with the date its fees were checked and where they came from."
      >
        {field(
          "dataSourceUrl",
          "Source",
          (props) => (
            <input type="url" className={inputClasses} {...props} />
          ),
          { hint: "The university’s own fee page or brochure." },
        )}
        {field("lastVerifiedOn", "Checked on", date)}
      </Section>

      <StickyActions>
        <Button type="submit" loading={pending}>
          {id ? "Save" : "Add course"}
        </Button>
        {state.status === "error" && (
          <p role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        )}
        {state.status === "saved" && (
          <p role="status" className="text-sm text-green-800">
            {state.message}
          </p>
        )}
      </StickyActions>
    </form>
  );
}
