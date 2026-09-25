"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  deletePartner,
  movePartnerLeads,
  type PartnerRemovalState,
} from "@/lib/partners/partner-removal-actions";

const inputClasses =
  "min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800";

function Message({ state }: { state: PartnerRemovalState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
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

/**
 * Gives every lead this partner holds to someone else, or back to the pool.
 * The section stays mounted after the move (when they hold nothing any more)
 * so the result is still shown.
 */
export function MoveLeadsSection({
  code,
  held,
  partners,
}: {
  code: string;
  held: number;
  partners: { userId: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState<
    PartnerRemovalState,
    FormData
  >(movePartnerLeads, { status: "idle" });

  if (held === 0 && state.status !== "done") return null;

  return (
    <section
      aria-labelledby="move-heading"
      className="self-start rounded-lg border border-gray-200 bg-white p-4"
    >
      <h2
        id="move-heading"
        className="text-sm font-semibold tracking-wide text-gray-500 uppercase"
      >
        Their leads
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Give every lead they hold to another partner, or back to the unassigned
        pool. Each move is written to the lead&rsquo;s history.
      </p>
      <div className="mt-4">
        {held > 0 && (
          <form
            action={formAction}
            onSubmit={keepValuesOnSubmit(formAction)}
            className="grid gap-3"
          >
            <input type="hidden" name="code" value={code} />
            <div>
              <label
                htmlFor="move-target"
                className="block text-sm font-medium text-gray-700"
              >
                Give all {held} {held === 1 ? "lead" : "leads"} to
              </label>
              <select
                id="move-target"
                name="target"
                defaultValue="unassigned"
                className={`${inputClasses} mt-1`}
              >
                <option value="unassigned">
                  Unassigned (give them out later)
                </option>
                {partners.map((partner) => (
                  <option key={partner.userId} value={partner.userId}>
                    {partner.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="move-reason"
                className="block text-sm font-medium text-gray-700"
              >
                Note (optional)
              </label>
              <input
                id="move-reason"
                name="reason"
                type="text"
                maxLength={500}
                className={`${inputClasses} mt-1`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="outline" loading={pending}>
                Move the leads
              </Button>
            </div>
          </form>
        )}
        <Message state={state} />
      </div>
    </section>
  );
}

/** For an account that never did anything; anything else is suspended instead. */
export function DeletePartnerForm({
  code,
  blocker,
}: {
  code: string;
  blocker: string | null;
}) {
  const [state, formAction, pending] = useActionState<
    PartnerRemovalState,
    FormData
  >(deletePartner, { status: "idle" });

  if (blocker) {
    return <p className="text-sm text-gray-600">{blocker}</p>;
  }

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="code" value={code} />
      <p className="text-sm text-gray-600">
        This account never held a lead or signed in, so it can be deleted.
      </p>
      <label className="flex items-start gap-3 text-sm text-gray-700">
        <input
          type="checkbox"
          name="confirm"
          value="yes"
          className="mt-0.5 size-5 shrink-0"
        />
        <span>I understand this can&rsquo;t be undone.</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="danger" loading={pending}>
          Delete this partner
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}
