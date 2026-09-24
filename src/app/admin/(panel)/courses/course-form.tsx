"use client";

import { type ReactNode, useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  type CatalogueState,
  saveCourse,
} from "@/lib/catalogue/course-catalogue-actions";
import {
  COURSE_LEVEL_LABELS,
  COURSE_LEVELS,
  type CourseField,
} from "@/lib/catalogue/course-catalogue-schema";

import {
  Field,
  type FieldInputProps,
  inputClasses,
  Section,
  StickyActions,
  textareaClasses,
} from "../form-parts";
import { Message } from "./catalogue-parts";

export type CourseFormValues = {
  name: string;
  slug: string;
  categorySlug: string;
  level: string;
  typicalDurationYears: string;
  shortDescription: string;
  overview: string;
  eligibilitySummary: string;
  careerScope: string;
  admissionProcess: string;
  seoTitle: string;
  seoDescription: string;
};

export const EMPTY_COURSE_FORM: CourseFormValues = {
  name: "",
  slug: "",
  categorySlug: "",
  level: "ug",
  typicalDurationYears: "",
  shortDescription: "",
  overview: "",
  eligibilitySummary: "",
  careerScope: "",
  admissionProcess: "",
  seoTitle: "",
  seoDescription: "",
};

/**
 * A course in the catalogue, and the words students read about it (CRS-03).
 * Keeps what was typed when the server says no (keepValuesOnSubmit).
 */
export function CourseForm({
  id,
  defaults,
  categories,
}: {
  id: string | null;
  defaults: CourseFormValues;
  categories: { value: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState<CatalogueState, FormData>(
    saveCourse,
    { status: "idle" },
  );
  const errors = (
    state.status === "error" ? (state.errors ?? {}) : {}
  ) as Partial<Record<CourseField, string>>;

  function field(
    name: keyof CourseFormValues,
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
  const area = (rows: number) =>
    function AreaInput(props: FieldInputProps) {
      return <textarea rows={rows} className={textareaClasses} {...props} />;
    };

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-5"
    >
      {id && <input type="hidden" name="id" value={id} />}

      <Section title="The course">
        {field("name", "Name", text, {
          wide: true,
          hint: "As students know it, for example “B.Tech - Robotics”.",
        })}
        {id ? (
          <div>
            <p className="block text-sm font-medium text-gray-700">
              Web address
            </p>
            <p className="mt-1 flex min-h-11 items-center rounded-md bg-gray-50 px-3 text-[15px] text-gray-700">
              {defaults.slug}
            </p>
            <p className="text-xs text-gray-500">
              Fixed once created: it is in links and Google.
            </p>
          </div>
        ) : (
          field("slug", "Web address (optional)", text, {
            hint: "Made from the name if left blank, for example btech-robotics. It can't be changed later.",
          })
        )}
        {field("categorySlug", "Field", (props) => (
          <select className={inputClasses} {...props}>
            <option value="">Choose…</option>
            {categories.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        ))}
        {field("level", "Level", (props) => (
          <select className={inputClasses} {...props}>
            {COURSE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {COURSE_LEVEL_LABELS[level]}
              </option>
            ))}
          </select>
        ))}
        {field(
          "typicalDurationYears",
          "Typical duration (years)",
          (props) => (
            <input
              type="text"
              inputMode="decimal"
              className={inputClasses}
              {...props}
            />
          ),
          { hint: "In half years: 1, 1.5, 2… Colleges set their own." },
        )}
      </Section>

      <Section
        title="What students read (English)"
        hint="Blank sections are left out of the page. Write only what you can stand behind; the page already shows fees, marks and exams from the colleges themselves."
      >
        {field("shortDescription", "Short description", area(2), {
          wide: true,
          hint: "One or two lines for course lists. At most 200 characters.",
        })}
        {field("overview", "Overview", area(7), {
          wide: true,
          hint: "What the course is, who it suits and what you study.",
        })}
        {field("eligibilitySummary", "Eligibility", area(3), {
          wide: true,
          hint: "The usual entry rules. Each college's own marks are shown separately.",
        })}
        {field("careerScope", "Career scope", area(5), { wide: true })}
        {field("admissionProcess", "Admission process", area(4), {
          wide: true,
        })}
      </Section>

      <Section
        title="Search engines"
        hint="Optional. Left blank, the course name and a line about its colleges are used."
      >
        {field("seoTitle", "Title in Google", text, {
          hint: "At most 70 characters.",
        })}
        {field("seoDescription", "Description in Google", area(2), {
          hint: "At most 170 characters.",
        })}
      </Section>

      <StickyActions>
        <Button type="submit" loading={pending}>
          {id ? "Save" : "Add course"}
        </Button>
        <Message state={state} />
      </StickyActions>
    </form>
  );
}
