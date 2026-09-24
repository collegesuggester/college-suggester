"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { FEE_BANDS } from "@/lib/catalogue/fee-bands";
import { type AddLeadState, addLead } from "@/lib/leads/add-lead-action";
import { CLASS_QUALIFICATIONS } from "@/lib/leads/lead-schema";
import {
  CLASS_QUALIFICATION_LABELS,
  MANUAL_SOURCES,
} from "@/lib/leads/manual-lead-schema";

import { Field, inputClasses } from "../../form-parts";

const BUDGET_LABELS: Record<(typeof FEE_BANDS)[number], string> = {
  "under-1l": "Under ₹1 L",
  "1l-3l": "₹1 L – ₹3 L",
  "3l-5l": "₹3 L – ₹5 L",
  "5l-8l": "₹5 L – ₹8 L",
  "8l-12l": "₹8 L – ₹12 L",
  "12l-16l": "₹12 L – ₹16 L",
  "16l-20l": "₹16 L – ₹20 L",
  "above-20l": "Above ₹20 L",
};

const CONSENT =
  "I confirm that this student (or their parent) has agreed to be contacted by College Suggester and its counsellors about college admissions, and to College Suggester keeping these details.";

function text(props: React.ComponentProps<"input">) {
  return <input type="text" className={inputClasses} {...props} />;
}

export function AddLeadForm({
  partners,
}: {
  partners: { userId: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState<AddLeadState, FormData>(
    addLead,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  // A saved lead clears the form for the next call; a rejected one keeps it.
  useResetAfterSuccess(formRef, state, (result) => result.status === "added");
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-2 sm:p-5"
    >
      <Field
        name="name"
        idPrefix="lead"
        label="Student name"
        error={errors.name}
        defaultValue=""
        input={text}
      />
      <Field
        name="phone"
        idPrefix="lead"
        label="Mobile number"
        hint="10 digits. +91 is fine."
        error={errors.phone}
        defaultValue=""
        input={(props) => (
          <input
            type="tel"
            inputMode="tel"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="whatsappPhone"
        idPrefix="lead"
        label="WhatsApp number"
        hint="Only if different."
        error={errors.whatsappPhone}
        defaultValue=""
        input={(props) => (
          <input
            type="tel"
            inputMode="tel"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="email"
        idPrefix="lead"
        label="Email"
        error={errors.email}
        defaultValue=""
        input={(props) => (
          <input type="email" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="classQualification"
        idPrefix="lead"
        label="Class / qualification"
        error={errors.classQualification}
        defaultValue=""
        input={(props) => (
          <select className={inputClasses} {...props}>
            <option value="">Not asked</option>
            {CLASS_QUALIFICATIONS.map((value) => (
              <option key={value} value={value}>
                {CLASS_QUALIFICATION_LABELS[value]}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="courseText"
        idPrefix="lead"
        label="Course interested in"
        hint="For example B.Tech CSE."
        error={errors.courseText}
        defaultValue=""
        input={text}
      />
      <Field
        name="percentage"
        idPrefix="lead"
        label="12th %"
        error={errors.percentage}
        defaultValue=""
        input={(props) => (
          <input
            type="text"
            inputMode="decimal"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="entranceExam"
        idPrefix="lead"
        label="Entrance exam"
        error={errors.entranceExam}
        defaultValue=""
        input={text}
      />
      <Field
        name="cityText"
        idPrefix="lead"
        label="Preferred city"
        error={errors.cityText}
        defaultValue=""
        input={text}
      />
      <Field
        name="budget"
        idPrefix="lead"
        label="Budget"
        error={errors.budget}
        defaultValue=""
        input={(props) => (
          <select className={inputClasses} {...props}>
            <option value="">Not asked</option>
            {FEE_BANDS.map((band) => (
              <option key={band} value={band}>
                {BUDGET_LABELS[band]}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="sourceChannel"
        idPrefix="lead"
        label="Where did this lead come from?"
        error={errors.sourceChannel}
        defaultValue="phone_call"
        input={(props) => (
          <select className={inputClasses} {...props}>
            {MANUAL_SOURCES.map((source) => (
              <option key={source.value} value={source.value}>
                {source.label}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="campaign"
        idPrefix="lead"
        label="Campaign"
        hint="Optional. For example an ad name."
        error={errors.campaign}
        defaultValue=""
        input={text}
      />
      <Field
        name="partnerId"
        idPrefix="lead"
        label="Give to partner"
        hint="Leave empty to assign later."
        error={errors.partnerId}
        defaultValue=""
        input={(props) => (
          <select className={inputClasses} {...props}>
            <option value="">Not assigned yet</option>
            {partners.map((partner) => (
              <option key={partner.userId} value={partner.userId}>
                {partner.label}
              </option>
            ))}
          </select>
        )}
      />
      <Field
        name="remarks"
        idPrefix="lead"
        label="Remarks"
        wide
        error={errors.remarks}
        defaultValue=""
        input={(props) => (
          <textarea
            rows={2}
            className={`${inputClasses} h-auto py-2`}
            {...props}
          />
        )}
      />

      <div className="sm:col-span-2">
        <label className="flex items-start gap-3 text-sm text-gray-700">
          <input
            type="checkbox"
            name="consent"
            className="mt-0.5 size-5 shrink-0"
          />
          <span>{CONSENT}</span>
        </label>
        {errors.consent && (
          <p role="alert" className="mt-1 text-sm text-red-700">
            {errors.consent}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          Add lead
        </Button>
        {state.status === "error" && (
          <p role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        )}
        {state.status === "added" && (
          <p role="status" className="text-sm text-green-800">
            {state.message}{" "}
            <Link
              href={`/admin/leads/${state.code}`}
              className="font-medium underline"
            >
              Open it
            </Link>
          </p>
        )}
        {state.status === "duplicate" && (
          <p role="status" className="text-sm text-amber-800">
            {state.message}{" "}
            <Link
              href={`/admin/leads/${state.code}`}
              className="font-medium underline"
            >
              Open {state.code}
            </Link>
          </p>
        )}
      </div>
    </form>
  );
}
