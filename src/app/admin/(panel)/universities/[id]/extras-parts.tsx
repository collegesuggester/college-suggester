"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  type ExtraState,
  moveUniversityItem,
} from "@/lib/catalogue/university-extras-actions";

/** What the last save did: a short confirmation, or what went wrong. */
export function FormMessage({ state }: { state: ExtraState }) {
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
 * Delete, with a second step: the first press only asks, so a slip of the
 * finger on a phone can't remove anything.
 */
export function DeleteItem({
  action,
  universityId,
  id,
  what,
}: {
  action: (state: ExtraState, formData: FormData) => Promise<ExtraState>;
  universityId: string;
  id: string;
  /** "this date", "this scholarship"… */
  what: string;
}) {
  const [asking, setAsking] = useState(false);
  const [state, formAction, pending] = useActionState<ExtraState, FormData>(
    action,
    { status: "idle" },
  );

  if (!asking) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setAsking(true)}
      >
        Delete
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="universityId" value={universityId} />
      <input type="hidden" name="id" value={id} />
      <span className="text-sm text-gray-700">Delete {what}?</span>
      <Button type="submit" variant="danger" size="sm" loading={pending}>
        Yes, delete
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setAsking(false)}
      >
        Cancel
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

/** Up and down, for lists whose order is the order on the website. */
export function MoveItem({
  universityId,
  id,
  kind,
  first,
  last,
  label,
}: {
  universityId: string;
  id: string;
  kind: "faq" | "scholarship";
  first: boolean;
  last: boolean;
  /** Named for screen readers: "Move “Is there a hostel?” up". */
  label: string;
}) {
  const [, formAction, pending] = useActionState<ExtraState, FormData>(
    moveUniversityItem,
    { status: "idle" },
  );

  return (
    <form action={formAction} className="flex gap-1">
      <input type="hidden" name="universityId" value={universityId} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <Button
        type="submit"
        name="direction"
        value="up"
        variant="ghost"
        size="sm"
        disabled={first || pending}
        aria-label={`Move “${label}” up`}
      >
        ↑
      </Button>
      <Button
        type="submit"
        name="direction"
        value="down"
        variant="ghost"
        size="sm"
        disabled={last || pending}
        aria-label={`Move “${label}” down`}
      >
        ↓
      </Button>
    </form>
  );
}
