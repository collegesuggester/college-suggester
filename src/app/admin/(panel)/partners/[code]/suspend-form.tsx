"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  setPartnerSuspended,
  type SuspendState,
} from "@/lib/partners/review-actions";

export function SuspendForm({
  code,
  suspended,
}: {
  code: string;
  suspended: boolean;
}) {
  const [state, formAction, pending] = useActionState<SuspendState, FormData>(
    setPartnerSuspended,
    { status: "idle" },
  );

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      className="grid gap-3"
    >
      <input type="hidden" name="code" value={code} />
      <input
        type="hidden"
        name="suspend"
        value={suspended ? "false" : "true"}
      />

      {!suspended && (
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="reason"
          >
            Reason for suspending
          </label>
          <input
            id="reason"
            name="reason"
            type="text"
            maxLength={1000}
            className="mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px]"
          />
        </div>
      )}

      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {state.message}
        </p>
      )}
      {state.status === "done" && (
        <p role="status" className="text-sm text-green-800">
          {state.message}
        </p>
      )}

      <Button
        type="submit"
        variant={suspended ? "primary" : "danger"}
        loading={pending}
        className="justify-self-start"
      >
        {suspended ? "Reactivate" : "Suspend"}
      </Button>
    </form>
  );
}
