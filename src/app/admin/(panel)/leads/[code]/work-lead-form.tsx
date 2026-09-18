"use client";

import { useActionState, useRef } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  LEAD_STATUS_LABELS,
  LEAD_STATUSES,
  type LeadStatus,
} from "@/lib/leads/lead-status";
import {
  updateLead,
  type UpdateLeadState,
} from "@/lib/leads/update-lead-action";

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

/**
 * What a counsellor does after the call: move the lead along, write down what
 * was said, and set the next call. One Save, so a half-finished update can't
 * leave the status changed and the remark lost.
 */
export function WorkLeadForm({
  code,
  status,
  followUp,
}: {
  code: string;
  status: LeadStatus;
  /** yyyy-mm-dd, as a date input wants it. */
  followUp: string;
}) {
  const [state, formAction, pending] = useActionState<
    UpdateLeadState,
    FormData
  >(updateLead, { status: "idle" });
  // A refused save keeps the remark; a saved one clears the box.
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (result) => result.status === "saved");

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      className="grid gap-4"
    >
      <input type="hidden" name="code" value={code} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="status"
          >
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status}
            className={fieldClasses}
          >
            {LEAD_STATUSES.map((value) => (
              <option key={value} value={value}>
                {LEAD_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="followUp"
          >
            Next follow-up
          </label>
          <input
            id="followUp"
            name="followUp"
            type="date"
            defaultValue={followUp}
            className={fieldClasses}
          />
        </div>
      </div>

      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="remark"
        >
          Add a remark
        </label>
        <textarea
          id="remark"
          name="remark"
          rows={3}
          maxLength={2000}
          placeholder="What was said on the call?"
          className={`${fieldClasses} py-2`}
        />
        <p className="mt-1 text-xs text-gray-500">
          Remarks are kept in the lead&rsquo;s history and can&rsquo;t be edited
          later.
        </p>
      </div>

      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {state.message}
        </p>
      )}
      {state.status === "saved" && (
        <p role="status" className="text-sm text-green-800">
          Saved.
        </p>
      )}

      <Button type="submit" loading={pending} className="justify-self-start">
        Save
      </Button>
    </form>
  );
}
