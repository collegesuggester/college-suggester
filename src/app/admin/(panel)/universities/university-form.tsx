"use client";

import { type ReactNode, useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  saveUniversity,
  type UniversityFormState,
} from "@/lib/catalogue/university-actions";
import {
  ADMISSION_STATUS_LABELS,
  ADMISSION_STATUSES,
  HOSTEL_LABELS,
  HOSTEL_TYPES,
  NAAC_GRADE_LABELS,
  NAAC_GRADES,
  UNIVERSITY_TYPE_LABELS,
  UNIVERSITY_TYPES,
  type UniversityField,
} from "@/lib/catalogue/university-schema";

/** Every field as the form shows it: text, ready for an input's value. */
export type UniversityFormValues = Record<UniversityField, string>;

const inputClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500 aria-[invalid=true]:border-red-600";
const textareaClasses = `${inputClasses} py-2`;

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <legend className="px-1 font-heading font-semibold text-ink">
        {title}
      </legend>
      {hint && <p className="mb-3 text-sm text-gray-600">{hint}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/**
 * The university editor (ADM-02).
 *
 * Losing a page of typing to one wrong PIN code is not acceptable, so it
 * submits through keepValuesOnSubmit. The server checks everything again.
 */
export function UniversityForm({
  id,
  defaults,
  states,
  cities,
}: {
  id: string | null;
  defaults: UniversityFormValues;
  states: { value: string; label: string }[];
  cities: string[];
}) {
  const [state, formAction, pending] = useActionState<
    UniversityFormState,
    FormData
  >(saveUniversity, { status: "idle" });
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  /** Label, input and error, wired together for screen readers. */
  function field(
    name: UniversityField,
    label: string,
    input: (props: {
      id: string;
      name: string;
      defaultValue: string;
      "aria-invalid": boolean;
      "aria-describedby"?: string;
    }) => ReactNode,
    { hint, wide = false }: { hint?: string; wide?: boolean } = {},
  ) {
    const inputId = `university-${name}`;
    const error = errors[name];
    const describedBy = [hint && `${inputId}-hint`, error && `${inputId}-error`]
      .filter(Boolean)
      .join(" ");
    return (
      <div className={wide ? "sm:col-span-2" : undefined}>
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-gray-700"
        >
          {label}
        </label>
        {hint && (
          <p id={`${inputId}-hint`} className="text-xs text-gray-500">
            {hint}
          </p>
        )}
        {input({
          id: inputId,
          name,
          defaultValue: defaults[name],
          "aria-invalid": Boolean(error),
          ...(describedBy ? { "aria-describedby": describedBy } : {}),
        })}
        {error && (
          <p id={`${inputId}-error`} className="mt-1 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    );
  }

  const text = (props: object) => (
    <input type="text" className={inputClasses} {...props} />
  );
  const lines = (rows: number) =>
    function LinesInput(props: object) {
      return <textarea rows={rows} className={textareaClasses} {...props} />;
    };
  const choice = (
    options: readonly string[],
    labels: Record<string, string>,
    blank: string,
  ) =>
    function ChoiceInput(props: object) {
      return (
        <select className={inputClasses} {...props}>
          <option value="">{blank}</option>
          {options.map((value) => (
            <option key={value} value={value}>
              {labels[value]}
            </option>
          ))}
        </select>
      );
    };

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-5"
    >
      {id && <input type="hidden" name="id" value={id} />}

      <Section title="Basics">
        {field("name", "Official name", text, {
          wide: true,
          hint: "Exactly as the university writes it. Shown in every language.",
        })}
        {field("shortName", "Short name", text, {
          hint: "For example KIIT or SOA.",
        })}
        {field("campusGroup", "Campus group", text, {
          hint: "Only when the university has several campuses: give each campus the same group name (for example SRM Institute of Science and Technology). Each campus stays its own page with its own fees; the pages link to each other.",
          wide: true,
        })}
        {field("type", "Type of institution", (props) => (
          <select className={inputClasses} {...props}>
            <option value="">Choose…</option>
            {UNIVERSITY_TYPES.map((value) => (
              <option key={value} value={value}>
                {UNIVERSITY_TYPE_LABELS[value]}
              </option>
            ))}
          </select>
        ))}
        {field("establishedYear", "Year established", (props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("slug", "Web address", text, {
          hint: "The end of /universities/… — leave blank to make it from the short name and city. Changing it later keeps the old address working.",
        })}
      </Section>

      <Section title="Location">
        {field("stateSlug", "State", (props) => (
          <select className={inputClasses} {...props}>
            <option value="">Choose…</option>
            {states.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ))}
        {field(
          "city",
          "City",
          (props) => (
            <>
              <input
                type="text"
                list="university-city-names"
                className={inputClasses}
                {...props}
              />
              <datalist id="university-city-names">
                {cities.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </>
          ),
          { hint: "In English. A new city is added automatically." },
        )}
        {field("address", "Address", text, { wide: true })}
        {field("pincode", "PIN code", (props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("websiteUrl", "Official website", (props) => (
          <input type="url" className={inputClasses} {...props} />
        ))}
      </Section>

      <Section title="Approvals and rankings">
        {field("approvals", "Approvals", lines(3), {
          hint: "One per line: UGC, AICTE, NAAC…",
        })}
        {field(
          "naacGrade",
          "NAAC grade",
          choice(NAAC_GRADES, NAAC_GRADE_LABELS, "Not given"),
        )}
        {field("nirfRank", "NIRF rank", (props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("nirfCategory", "NIRF category", text, {
          hint: "For example Engineering or Overall.",
        })}
        {field("nirfYear", "NIRF year", (props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("campusAcres", "Campus size (acres)", (props) => (
          <input
            type="text"
            inputMode="decimal"
            className={inputClasses}
            {...props}
          />
        ))}
      </Section>

      <Section title="Hostel and admission">
        {field(
          "hostel",
          "Hostel",
          choice(HOSTEL_TYPES, HOSTEL_LABELS, "Not given"),
        )}
        {field(
          "admissionStatus",
          "Admission status",
          choice(ADMISSION_STATUSES, ADMISSION_STATUS_LABELS, "Not given"),
        )}
        {field("hostelFeeMin", "Lowest hostel fee per year (₹)", (props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("hostelFeeMax", "Highest hostel fee per year (₹)", (props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        ))}
      </Section>

      <Section title="Placements">
        {field("placementYear", "Placement year", (props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("placementPercent", "Students placed (%)", (props) => (
          <input
            type="text"
            inputMode="decimal"
            className={inputClasses}
            {...props}
          />
        ))}
        {field(
          "placementLevel",
          "Placement level (1–5 stars)",
          (props) => (
            <select className={inputClasses} {...props}>
              <option value="">Not rated</option>
              {[5, 4, 3, 2, 1].map((stars) => (
                <option key={stars} value={stars}>
                  {"★".repeat(stars)} ({stars})
                </option>
              ))}
            </select>
          ),
          {
            hint: "Our own rating from the placement figures. Shown as stars on the college card.",
          },
        )}
        {field("highestPackageLpa", "Highest package (LPA)", (props) => (
          <input
            type="text"
            inputMode="decimal"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("averagePackageLpa", "Average package (LPA)", (props) => (
          <input
            type="text"
            inputMode="decimal"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("medianPackageLpa", "Median package (LPA)", (props) => (
          <input
            type="text"
            inputMode="decimal"
            className={inputClasses}
            {...props}
          />
        ))}
        {field("topRecruiters", "Top recruiters", lines(4), {
          hint: "One per line.",
        })}
      </Section>

      <Section
        title="About (English)"
        hint="Hindi, Bengali and Odia versions come in a later step, with auto-translate. Until then those pages show this English text."
      >
        {field("overviewShort", "Short overview", lines(2), {
          wide: true,
          hint: "Two or three lines for cards and search results. At most 300 characters.",
        })}
        {field("about", "About", lines(6), { wide: true })}
        {field("highlights", "Highlights", lines(4), { hint: "One per line." })}
        {field("facilities", "Facilities", lines(4), { hint: "One per line." })}
        {field("admissionProcess", "Admission process", lines(4), {
          wide: true,
        })}
        {field("otherRankings", "Other rankings", lines(2), { wide: true })}
      </Section>

      <Section
        title="Search engines"
        hint="Optional. Left blank, the name and short overview are used."
      >
        {field("seoTitle", "Title in Google", text, {
          hint: "At most 70 characters.",
        })}
        {field("seoDescription", "Description in Google", lines(2), {
          hint: "At most 170 characters.",
        })}
      </Section>

      <Section
        title="Checking"
        hint="Nothing goes live without a date it was checked and where the details came from. No guessed fees, rankings or packages."
      >
        {field("dataSourceUrls", "Sources", lines(3), {
          wide: true,
          hint: "One web address per line: the university's own pages, NIRF, NAAC…",
        })}
        {field("lastVerifiedOn", "Last verified", (props) => (
          <input type="date" className={inputClasses} {...props} />
        ))}
        {field("verifiedBy", "Verified by", text)}
        <div className="sm:col-span-2">
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-700">
            <input
              type="checkbox"
              name="withoutDonationClaim"
              defaultChecked={defaults.withoutDonationClaim === "on"}
              className="size-5"
            />
            Claims admission without donation
          </label>
        </div>
        {field(
          "claimProofUrl",
          "Proof of the claim",
          (props) => (
            <input type="url" className={inputClasses} {...props} />
          ),
          {
            wide: true,
            hint: "Required with the claim above: a link to the university's own notice.",
          },
        )}
        {field("adminNotes", "Notes for the team", lines(3), {
          wide: true,
          hint: "Never shown on the website.",
        })}
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-gray-200 bg-white/95 px-4 py-3">
        <Button type="submit" loading={pending}>
          {id ? "Save" : "Add university"}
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
      </div>
    </form>
  );
}
