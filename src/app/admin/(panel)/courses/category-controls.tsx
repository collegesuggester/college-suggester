"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  type CatalogueState,
  createCategory,
  renameCategory,
  setCategoryVisibility,
} from "@/lib/catalogue/course-catalogue-actions";

import { inputClasses } from "../form-parts";
import { Message } from "./catalogue-parts";

/** Add a field (Engineering, Law…). Its web address comes from the name. */
export function AddCategoryForm() {
  const [state, formAction, pending] = useActionState<CatalogueState, FormData>(
    createCategory,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (result) => result.status === "saved");
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div>
        <label
          htmlFor="new-category-name"
          className="block text-sm font-medium text-gray-700"
        >
          Name of the field
        </label>
        <input
          id="new-category-name"
          name="name"
          type="text"
          aria-invalid={Boolean(errors.name)}
          className={inputClasses}
        />
        {errors.name && (
          <p className="mt-1 text-sm text-red-700">{errors.name}</p>
        )}
      </div>
      <div>
        <label
          htmlFor="new-category-slug"
          className="block text-sm font-medium text-gray-700"
        >
          Web address (optional)
        </label>
        <input
          id="new-category-slug"
          name="slug"
          type="text"
          aria-invalid={Boolean(errors.slug)}
          placeholder="Made from the name"
          className={inputClasses}
        />
        {errors.slug && (
          <p className="mt-1 text-sm text-red-700">{errors.slug}</p>
        )}
      </div>
      <Button type="submit" loading={pending}>
        Add field
      </Button>
      <div className="sm:col-span-3">
        <Message state={state} />
      </div>
    </form>
  );
}

/** Rename a field, and hide or show it. */
export function CategoryControls({
  id,
  name,
  visible,
}: {
  id: string;
  name: string;
  visible: boolean;
}) {
  const [renaming, setRenaming] = useState(false);
  const [renameState, renameAction, renamePending] = useActionState<
    CatalogueState,
    FormData
  >(renameCategory, { status: "idle" });
  const [visibilityState, visibilityAction, visibilityPending] = useActionState<
    CatalogueState,
    FormData
  >(setCategoryVisibility, {
    status: "idle",
  });

  return (
    <div className="flex flex-wrap items-center gap-1">
      {renaming ? (
        <form
          action={renameAction}
          onSubmit={keepValuesOnSubmit(renameAction)}
          className="flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="id" value={id} />
          <label htmlFor={`rename-${id}`} className="sr-only">
            New name for {name}
          </label>
          <input
            id={`rename-${id}`}
            name="name"
            type="text"
            defaultValue={name}
            className={`${inputClasses} !mt-0 max-w-56`}
          />
          <Button type="submit" size="sm" loading={renamePending}>
            Save name
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setRenaming(false)}
          >
            Close
          </Button>
          <Message state={renameState} />
        </form>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setRenaming(true)}
        >
          Rename
        </Button>
      )}

      <form action={visibilityAction}>
        <input type="hidden" name="id" value={id} />
        <input
          type="hidden"
          name="visibility"
          value={visible ? "hidden" : "live"}
        />
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          loading={visibilityPending}
        >
          {visible ? "Hide field" : "Show field"}
        </Button>
      </form>
      <Message state={visibilityState} />
    </div>
  );
}
