"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  createLandingPage,
  type LandingState,
  saveLandingPage,
  setLandingVisible,
} from "@/lib/content/landing-actions";

import { Field, inputClasses } from "../../form-parts";

export type LandingDefaults = {
  headline: string;
  subheadline: string;
  bullets: string;
  formTitle: string;
  seoTitle: string;
  seoDescription: string;
  isIndexable: boolean;
};

function Message({ state }: { state: LandingState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
    );
  }
  if (state.status === "saved") {
    return (
      <p role="status" className="text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}

/** The headline, reasons, form title and Google words: new page or edit. */
export function LandingForm({
  slug,
  defaults,
}: {
  /** Set when editing: the address is fixed once the page exists. */
  slug: string | null;
  defaults: LandingDefaults;
}) {
  const [state, formAction, pending] = useActionState<LandingState, FormData>(
    slug ? saveLandingPage : createLandingPage,
    { status: "idle" },
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
    >
      {slug ? (
        <input type="hidden" name="slug" value={slug} />
      ) : (
        <Field
          name="slug"
          idPrefix="landing"
          label="Web address"
          hint="Lowercase letters, digits and hyphens: the ad points at /your-address. It can't change later."
          error={errors.slug}
          defaultValue=""
          input={(props) => (
            <input type="text" className={inputClasses} {...props} />
          )}
        />
      )}
      <Field
        name="headline"
        idPrefix="landing"
        label="Headline"
        error={errors.headline}
        defaultValue={defaults.headline}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="subheadline"
        idPrefix="landing"
        label="Line under the headline"
        hint="Optional."
        error={errors.subheadline}
        defaultValue={defaults.subheadline}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="bullets"
        idPrefix="landing"
        label="Reasons"
        hint="One per line, up to eight. Only things that are true today."
        error={errors.bullets}
        defaultValue={defaults.bullets}
        input={(props) => (
          <textarea
            rows={5}
            className={`${inputClasses} h-auto py-2`}
            {...props}
          />
        )}
      />
      <Field
        name="formTitle"
        idPrefix="landing"
        label="Form title"
        hint="Optional. Blank says “Get free counselling”."
        error={errors.formTitle}
        defaultValue={defaults.formTitle}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="seoTitle"
        idPrefix="landing"
        label="Google title"
        hint="Optional. Up to 70 characters."
        error={errors.seoTitle}
        defaultValue={defaults.seoTitle}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="seoDescription"
        idPrefix="landing"
        label="Google description"
        hint="Optional. Up to 170 characters."
        error={errors.seoDescription}
        defaultValue={defaults.seoDescription}
        input={(props) => (
          <textarea
            rows={2}
            className={`${inputClasses} h-auto py-2`}
            {...props}
          />
        )}
      />
      <label className="flex items-start gap-3 text-sm text-gray-700">
        <input
          type="checkbox"
          name="isIndexable"
          defaultChecked={defaults.isIndexable}
          className="mt-0.5 size-5 shrink-0"
        />
        <span>
          Let Google list this page. Leave it off for a page only your ad should
          send people to.
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          {slug ? "Save page" : "Create page"}
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function LandingVisibility({
  slug,
  live,
}: {
  slug: string;
  live: boolean;
}) {
  const [state, formAction, pending] = useActionState<LandingState, FormData>(
    setLandingVisible,
    { status: "idle" },
  );
  return (
    <form
      action={formAction}
      className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-4"
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="visible" value={live ? "false" : "true"} />
      <Button
        type="submit"
        variant={live ? "outline" : "cta"}
        loading={pending}
      >
        {live ? "Hide from the website" : "Publish on the website"}
      </Button>
      <Message state={state} />
    </form>
  );
}
