"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  archiveUniversity,
  restoreUniversity,
  setUniversityVisibility,
  type UniversityStatusState,
} from "@/lib/catalogue/university-actions";
import type { RedirectOption } from "@/lib/catalogue/university-paths";

/** What happened, or what stands in the way. */
export function Outcome({ state }: { state: UniversityStatusState }) {
  if (state.status === "error") {
    return (
      <div
        role="alert"
        className="rounded-md bg-red-50 p-3 text-sm text-red-700"
      >
        <p>{state.message}</p>
        {state.blockers && (
          <ul className="mt-1 list-disc ps-5">
            {state.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (state.status === "done") {
    return (
      <p role="status" className="text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}

/** Live or Hidden (ADM-08). */
export function VisibilityForm({
  id,
  live,
  blockers,
}: {
  id: string;
  live: boolean;
  blockers: string[];
}) {
  const [state, formAction, pending] = useActionState<
    UniversityStatusState,
    FormData
  >(setUniversityVisibility, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="visibility" value={live ? "hidden" : "live"} />

      {!live && blockers.length > 0 && state.status === "idle" && (
        <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          <p className="font-medium">Before it can go live:</p>
          <ul className="mt-1 list-disc ps-5">
            {blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </div>
      )}

      <Outcome state={state} />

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

/** Delete = Archive (ADM-09): hidden, restorable, and its address redirects. */
export function ArchiveForm({
  id,
  options,
}: {
  id: string;
  options: RedirectOption[];
}) {
  const [state, formAction, pending] = useActionState<
    UniversityStatusState,
    FormData
  >(archiveUniversity, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <div>
        <label
          htmlFor="archive-redirect"
          className="block text-sm font-medium text-gray-700"
        >
          Send visitors of its page to
        </label>
        <select
          id="archive-redirect"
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

      <Outcome state={state} />

      <Button
        type="submit"
        variant="danger"
        loading={pending}
        className="justify-self-start"
      >
        Archive
      </Button>
    </form>
  );
}

export function RestoreForm({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState<
    UniversityStatusState,
    FormData
  >(restoreUniversity, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <Outcome state={state} />
      <Button type="submit" loading={pending} className="justify-self-start">
        Restore
      </Button>
    </form>
  );
}
