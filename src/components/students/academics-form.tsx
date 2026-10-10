"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useActionState, useId } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { CLASS_QUALIFICATIONS } from "@/lib/leads/lead-schema";
import { type Academics, BOARDS, STREAMS } from "@/lib/students/academics";
import {
  type AcademicsState,
  saveAcademics,
} from "@/lib/students/profile-actions";

const inputClasses =
  "mt-1 block min-h-12 w-full rounded-md border border-gray-300 bg-white px-3 text-base focus:border-primary-500";

type BoxProps = {
  id: string;
  name: keyof Academics;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
};

/** One labelled box. Outside the form, so React keeps what was typed. */
function Box({
  formId,
  name,
  label,
  hint,
  error,
  children,
}: {
  formId: string;
  name: keyof Academics;
  label: string;
  hint?: string;
  /** Already in the student's language. */
  error?: string;
  children: (props: BoxProps) => ReactNode;
}) {
  const id = `${formId}-${name}`;
  const describedBy =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy,
      })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-gray-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** My Profile's academic details (DASH-02): every box optional. */
export function AcademicsForm({ values }: { values: Academics }) {
  const t = useTranslations("Student");
  const lead = useTranslations("LeadForm");
  const id = useId();
  const [state, action, pending] = useActionState<AcademicsState, FormData>(
    saveAcademics,
    { status: "idle" },
  );
  const errors = state.status === "error" ? state.errors : {};
  const problem = (name: keyof Academics) => {
    const key = errors[name];
    return key ? t(key) : undefined;
  };
  const text = (value: number | string | null) =>
    value === null ? "" : String(value);

  return (
    <form
      action={action}
      onSubmit={keepValuesOnSubmit(action)}
      noValidate
      className="grid gap-5 sm:grid-cols-2"
    >
      <Box
        formId={id}
        name="classQualification"
        error={problem("classQualification")}
        label={t("qualificationLabel")}
      >
        {(props) => (
          <select
            {...props}
            defaultValue={values.classQualification ?? ""}
            className={inputClasses}
          >
            <option value="">{t("notSaid")}</option>
            {CLASS_QUALIFICATIONS.map((value) => (
              <option key={value} value={value}>
                {lead(`classOptions.${value}`)}
              </option>
            ))}
          </select>
        )}
      </Box>
      <Box
        formId={id}
        name="passingYear"
        error={problem("passingYear")}
        label={t("passingYearLabel")}
      >
        {(props) => (
          <input
            {...props}
            inputMode="numeric"
            maxLength={4}
            defaultValue={text(values.passingYear)}
            className={inputClasses}
          />
        )}
      </Box>
      <Box
        formId={id}
        name="class10Percentage"
        error={problem("class10Percentage")}
        label={t("class10Label")}
      >
        {(props) => (
          <input
            {...props}
            inputMode="decimal"
            maxLength={6}
            defaultValue={text(values.class10Percentage)}
            className={inputClasses}
          />
        )}
      </Box>
      <Box
        formId={id}
        name="percentage"
        error={problem("percentage")}
        label={t("class12Label")}
      >
        {(props) => (
          <input
            {...props}
            inputMode="decimal"
            maxLength={6}
            defaultValue={text(values.percentage)}
            className={inputClasses}
          />
        )}
      </Box>
      <Box
        formId={id}
        name="class12Stream"
        error={problem("class12Stream")}
        label={t("streamLabel")}
      >
        {(props) => (
          <select
            {...props}
            defaultValue={values.class12Stream ?? ""}
            className={inputClasses}
          >
            <option value="">{t("notSaid")}</option>
            {STREAMS.map((value) => (
              <option key={value} value={value}>
                {t(`stream_${value}`)}
              </option>
            ))}
          </select>
        )}
      </Box>
      <Box
        formId={id}
        name="class12Board"
        error={problem("class12Board")}
        label={t("boardLabel")}
      >
        {(props) => (
          <select
            {...props}
            defaultValue={values.class12Board ?? ""}
            className={inputClasses}
          >
            <option value="">{t("notSaid")}</option>
            {BOARDS.map((value) => (
              <option key={value} value={value}>
                {t(`board_${value}`)}
              </option>
            ))}
          </select>
        )}
      </Box>
      <Box
        formId={id}
        name="entranceExam"
        error={problem("entranceExam")}
        label={t("examLabel")}
      >
        {(props) => (
          <input
            {...props}
            maxLength={60}
            placeholder={t("examPlaceholder")}
            defaultValue={values.entranceExam ?? ""}
            className={inputClasses}
          />
        )}
      </Box>
      <Box
        formId={id}
        name="entranceRank"
        error={problem("entranceRank")}
        label={t("rankLabel")}
        hint={t("rankHint")}
      >
        {(props) => (
          <input
            {...props}
            inputMode="numeric"
            maxLength={9}
            defaultValue={text(values.entranceRank)}
            className={inputClasses}
          />
        )}
      </Box>

      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <Button type="submit" loading={pending}>
          {t("saveAcademics")}
        </Button>
        {state.status === "saved" && (
          <p role="status" className="text-sm font-medium text-green-700">
            {t("saved")}
          </p>
        )}
        {state.status === "noEnquiry" && (
          <p role="alert" className="text-sm text-red-700">
            {t("academicsNoEnquiry")}
          </p>
        )}
      </div>
    </form>
  );
}
