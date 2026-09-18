"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  reviewApplication,
  type ReviewState,
} from "@/lib/partners/review-actions";

const fieldClasses =
  "mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-[15px] text-gray-800 focus:border-primary-500";

/**
 * The decision, in the client's order: check the documents offline and tick
 * the box, then approve (PRT-13). Approve is disabled until the tick is on, so
 * the order can't be skipped by accident.
 */
export function ReviewForm({
  id,
  documentsVerified,
  decided,
}: {
  id: string;
  documentsVerified: boolean;
  /** Approved or rejected already: nothing left to decide. */
  decided: boolean;
}) {
  const [state, formAction, pending] = useActionState<ReviewState, FormData>(
    reviewApplication,
    { status: "idle" },
  );

  // Kept mounted after approval on purpose: the page re-renders as "decided",
  // and unmounting here would lose the one-time password before anyone saw it.
  if (state.status === "approved") {
    return (
      <div
        role="status"
        className="rounded-lg border border-green-600 bg-green-50 p-4"
      >
        <p className="font-semibold text-ink">
          Approved as {state.code}. Their account is ready.
        </p>
        <dl className="mt-3 grid gap-2 text-sm">
          <div>
            <dt className="text-gray-500">Sign-in email</dt>
            <dd className="font-medium text-ink">{state.email}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Temporary password</dt>
            <dd className="font-mono text-base font-semibold text-ink">
              {state.password}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-gray-700">
          This is the only time the password is shown. Send it to them over
          WhatsApp or a call — they&rsquo;ll be asked to choose their own the
          first time they sign in.
        </p>
      </div>
    );
  }

  if (decided) return null;

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      className="grid gap-4"
    >
      <input type="hidden" name="id" value={id} />

      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="notes"
        >
          Notes (admin only)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={2}
          maxLength={2000}
          className={fieldClasses}
        />
      </div>

      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="reason"
        >
          Reason, if rejecting
        </label>
        <input
          id="reason"
          name="reason"
          type="text"
          maxLength={1000}
          className={fieldClasses}
        />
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

      <div className="flex flex-wrap gap-2">
        {!documentsVerified && (
          <Button
            type="submit"
            name="decision"
            value="verify_documents"
            variant="outline"
            loading={pending}
          >
            Documents verified
          </Button>
        )}
        <Button
          type="submit"
          name="decision"
          value="approve"
          variant="cta"
          loading={pending}
          disabled={!documentsVerified}
        >
          Approve and create account
        </Button>
        <Button
          type="submit"
          name="decision"
          value="hold"
          variant="ghost"
          loading={pending}
        >
          Put on hold
        </Button>
        <Button
          type="submit"
          name="decision"
          value="reject"
          variant="danger"
          loading={pending}
        >
          Reject
        </Button>
      </div>
      {!documentsVerified && (
        <p className="text-xs text-gray-500">
          Approve unlocks once the PAN, ID proof and signed agreement have been
          checked and &ldquo;Documents verified&rdquo; is ticked.
        </p>
      )}
    </form>
  );
}
