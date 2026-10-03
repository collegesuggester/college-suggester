"use client";

import { useActionState, useRef } from "react";

import { useResetAfterSuccess } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { type BlogState, createCategory } from "@/lib/blog/blog-actions";

import { inputClasses } from "../../form-parts";

/** Adds a blog category by name; its address is made from the name. */
export function CategoryForm() {
  const [state, action, pending] = useActionState<BlogState, FormData>(
    createCategory,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (s) => s.status === "saved");
  return (
    <form
      ref={formRef}
      action={action}
      className="flex flex-wrap items-end gap-2"
    >
      <label className="grid gap-1 text-sm">
        <span className="font-medium text-gray-700">New category</span>
        <input
          name="name"
          required
          maxLength={80}
          placeholder="e.g. Admission guides"
          className={`${inputClasses} w-64`}
        />
      </label>
      <Button type="submit" size="sm" variant="outline" loading={pending}>
        Add category
      </Button>
      {state.status === "saved" && (
        <span role="status" className="text-sm text-green-800">
          {state.message}
        </span>
      )}
      {state.status === "error" && (
        <span role="alert" className="text-sm text-red-700">
          {state.message}
        </span>
      )}
    </form>
  );
}
