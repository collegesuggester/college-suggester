"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  type JeeSettingState,
  saveJeeSetting,
} from "@/lib/content/jee-setting-actions";

import { Field, inputClasses } from "../form-parts";

type Defaults = { candidates: string; year: string; sourceUrl: string };

export function JeeSettingForm({ defaults }: { defaults: Defaults }) {
  const [state, formAction, pending] = useActionState<
    JeeSettingState,
    FormData
  >(saveJeeSetting, { status: "idle" });
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field
        name="candidates"
        idPrefix="jee"
        label="Candidates who appeared"
        hint="Written the Indian way is fine: 13,00,000. Leave all three blank to hide the percentile box."
        error={errors.candidates}
        defaultValue={defaults.candidates}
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
        name="year"
        idPrefix="jee"
        label="Year of this count"
        error={errors.year}
        defaultValue={defaults.year}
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
        name="sourceUrl"
        idPrefix="jee"
        label="Source"
        hint="The official NTA notice or result page this number came from."
        error={errors.sourceUrl}
        defaultValue={defaults.sourceUrl}
        wide
        input={(props) => (
          <input type="url" className={inputClasses} {...props} />
        )}
      />

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save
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
