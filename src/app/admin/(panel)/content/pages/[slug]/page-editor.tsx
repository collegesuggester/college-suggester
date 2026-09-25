"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  type PageState,
  savePage,
  setPageVisibility,
} from "@/lib/content/page-actions";

import { Field, inputClasses } from "../../../form-parts";

function Message({ state }: { state: PageState }) {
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

/**
 * The page's words and its Google title and description, then Publish / Hide.
 * The text is simple HTML: headings (h2, h3), paragraphs (p), lists (ul, ol,
 * li), bold, italic and links. Anything else is removed when it is saved.
 */
export function PageEditor({
  slug,
  live,
  defaults,
}: {
  slug: string;
  live: boolean;
  defaults: {
    title: string;
    body: string;
    seoTitle: string;
    seoDescription: string;
  };
}) {
  const [state, formAction, pending] = useActionState<PageState, FormData>(
    savePage,
    { status: "idle" },
  );
  const [visibilityState, visibilityAction, switching] = useActionState<
    PageState,
    FormData
  >(setPageVisibility, { status: "idle" });
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <div className="grid gap-6">
      <form
        action={formAction}
        onSubmit={keepValuesOnSubmit(formAction)}
        noValidate
        className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <input type="hidden" name="slug" value={slug} />
        <Field
          name="title"
          idPrefix="page"
          label="Title"
          error={errors.title}
          defaultValue={defaults.title}
          input={(props) => (
            <input type="text" className={inputClasses} {...props} />
          )}
        />
        <Field
          name="body"
          idPrefix="page"
          label="Page text"
          hint="Simple HTML: <h2> for headings, <p> for paragraphs, <ul><li> for lists, <strong> for bold, <a href> for links."
          error={errors.body}
          defaultValue={defaults.body}
          input={(props) => (
            <textarea
              rows={18}
              className={`${inputClasses} h-auto py-2 font-mono text-sm`}
              {...props}
            />
          )}
        />
        <Field
          name="seoTitle"
          idPrefix="page"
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
          idPrefix="page"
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
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending}>
            Save page
          </Button>
          <Message state={state} />
        </div>
      </form>

      <form
        action={visibilityAction}
        className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-4"
      >
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="visible" value={live ? "false" : "true"} />
        <Button
          type="submit"
          variant={live ? "outline" : "cta"}
          loading={switching}
        >
          {live ? "Hide from the website" : "Publish on the website"}
        </Button>
        <Message state={visibilityState} />
      </form>
    </div>
  );
}
