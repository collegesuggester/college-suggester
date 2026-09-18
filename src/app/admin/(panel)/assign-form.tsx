"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { assignLeads, type AssignState } from "@/lib/leads/assign-action";

/**
 * Giving leads to a partner (LEAD-06).
 *
 * Used for one lead on its page, and for many from the inbox — there the
 * row checkboxes join this form through the HTML `form` attribute, so the list
 * can stay a list of links.
 */
export function AssignForm({
  formId,
  codes = [],
  partners,
  compact = false,
}: {
  formId?: string;
  /** Set for a single lead; empty when the inbox checkboxes supply them. */
  codes?: string[];
  partners: { userId: string; label: string }[];
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AssignState, FormData>(
    assignLeads,
    { status: "idle" },
  );

  if (partners.length === 0) {
    return (
      <p className="text-sm text-gray-600">
        No active partners yet. Approve a partner application first.
      </p>
    );
  }

  return (
    <form id={formId} action={formAction} className="grid gap-3">
      {codes.map((code) => (
        <input key={code} type="hidden" name="codes" value={code} />
      ))}

      <div
        className={compact ? "flex flex-wrap items-end gap-2" : "grid gap-3"}
      >
        <div className={compact ? "min-w-56 flex-1" : undefined}>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor={`${formId ?? "assign"}-partner`}
          >
            {compact ? "Assign selected to" : "Partner"}
          </label>
          <select
            id={`${formId ?? "assign"}-partner`}
            name="partnerId"
            required
            defaultValue=""
            className="mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px]"
          >
            <option value="" disabled>
              Choose a partner
            </option>
            {partners.map((partner) => (
              <option key={partner.userId} value={partner.userId}>
                {partner.label}
              </option>
            ))}
          </select>
        </div>

        {!compact && (
          <div>
            <label
              className="block text-sm font-medium text-gray-700"
              htmlFor={`${formId ?? "assign"}-reason`}
            >
              Reason (optional)
            </label>
            <input
              id={`${formId ?? "assign"}-reason`}
              name="reason"
              type="text"
              maxLength={500}
              placeholder="e.g. Odia-speaking partner"
              className="mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px]"
            />
          </div>
        )}

        <Button type="submit" loading={pending} className="justify-self-start">
          Assign
        </Button>
      </div>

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
    </form>
  );
}
