"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import type { ContentItemState } from "@/lib/content/faq-testimonial-actions";

type Action = (
  state: ContentItemState,
  formData: FormData,
) => Promise<ContentItemState>;

export function Message({ state }: { state: ContentItemState }) {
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
 * Earlier / later, Show or Hide, and Delete (after a confirmation) for one
 * item in a list the client arranges. `label` names the item for screen
 * readers; `noun` is what it is called in the confirmation.
 */
export function ItemToolbar({
  id,
  label,
  noun,
  visible,
  first,
  last,
  moveAction,
  visibleAction,
  deleteAction,
}: {
  id: string;
  label: string;
  noun: string;
  visible: boolean;
  first: boolean;
  last: boolean;
  moveAction: Action;
  visibleAction: Action;
  deleteAction: Action;
}) {
  const [moveState, doMove, moving] = useActionState<
    ContentItemState,
    FormData
  >(moveAction, { status: "idle" });
  const [visibleState, doVisible, toggling] = useActionState<
    ContentItemState,
    FormData
  >(visibleAction, { status: "idle" });
  const [deleteState, doDelete, deleting] = useActionState<
    ContentItemState,
    FormData
  >(deleteAction, { status: "idle" });
  const [asking, setAsking] = useState(false);

  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-1">
        <form action={doMove} className="flex gap-1">
          <input type="hidden" name="id" value={id} />
          <Button
            type="submit"
            name="direction"
            value="up"
            variant="ghost"
            size="sm"
            disabled={first || moving}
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
            disabled={last || moving}
            aria-label={`Move “${label}” down`}
          >
            ↓
          </Button>
        </form>
        <form action={doVisible}>
          <input type="hidden" name="id" value={id} />
          <input
            type="hidden"
            name="visible"
            value={visible ? "false" : "true"}
          />
          <Button type="submit" variant="outline" size="sm" loading={toggling}>
            {visible ? "Hide" : "Show"}
          </Button>
        </form>
        {asking ? (
          <form action={doDelete} className="flex items-center gap-1">
            <input type="hidden" name="id" value={id} />
            <span className="text-sm text-gray-700">Delete this {noun}?</span>
            <Button type="submit" variant="danger" size="sm" loading={deleting}>
              Yes, delete
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setAsking(false)}
            >
              No
            </Button>
          </form>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAsking(true)}
          >
            Delete
          </Button>
        )}
      </div>
      <Message state={moveState} />
      <Message state={visibleState} />
      <Message state={deleteState} />
    </div>
  );
}
