"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  archiveCourse,
  type CatalogueState,
  restoreCourse,
  setCourseVisibility,
} from "@/lib/catalogue/course-catalogue-actions";
import type { CourseRedirectOption } from "@/lib/catalogue/course-catalogue-schema";

import { Message } from "./catalogue-parts";

/** Live or Hidden. */
export function CourseVisibilityForm({
  id,
  live,
}: {
  id: string;
  live: boolean;
}) {
  const [state, formAction, pending] = useActionState<CatalogueState, FormData>(
    setCourseVisibility,
    { status: "idle" },
  );

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="visibility" value={live ? "hidden" : "live"} />
      <Message state={state} />
      <Button
        type="submit"
        variant={live ? "outline" : "cta"}
        loading={pending}
        className="justify-self-start"
      >
        {live ? "Hide from website" : "Make live"}
      </Button>
    </form>
  );
}

/** Delete = Archive: off the site, restorable, and its address redirects. */
export function CourseArchiveForm({
  id,
  options,
}: {
  id: string;
  options: CourseRedirectOption[];
}) {
  const [state, formAction, pending] = useActionState<CatalogueState, FormData>(
    archiveCourse,
    { status: "idle" },
  );

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <div>
        <label
          htmlFor="course-archive-redirect"
          className="block text-sm font-medium text-gray-700"
        >
          Send visitors of its page to
        </label>
        <select
          id="course-archive-redirect"
          name="redirectTo"
          defaultValue={options[0]?.path}
          className="mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px]"
        >
          {options.map((option) => (
            <option key={option.path} value={option.path}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <Message state={state} />
      <Button
        type="submit"
        variant="danger"
        loading={pending}
        className="justify-self-start"
      >
        Archive course
      </Button>
    </form>
  );
}

export function CourseRestoreForm({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState<CatalogueState, FormData>(
    restoreCourse,
    { status: "idle" },
  );

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <Message state={state} />
      <Button type="submit" loading={pending} className="justify-self-start">
        Restore course
      </Button>
    </form>
  );
}
