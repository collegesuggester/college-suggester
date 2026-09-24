"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  type CatalogueState,
  moveCategory,
  moveCourse,
} from "@/lib/catalogue/course-catalogue-actions";

/** What the last action did, or what went wrong. */
export function Message({ state }: { state: CatalogueState }) {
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

/** Earlier / later, for lists whose order is the order on the website. */
export function MoveButtons({
  kind,
  id,
  first,
  last,
  label,
}: {
  kind: "course" | "category";
  id: string;
  first: boolean;
  last: boolean;
  /** Named for screen readers: "Move “B.Tech CSE” earlier". */
  label: string;
}) {
  const [, formAction, pending] = useActionState<CatalogueState, FormData>(
    kind === "course" ? moveCourse : moveCategory,
    { status: "idle" },
  );

  return (
    <form action={formAction} className="flex gap-1">
      <input type="hidden" name="id" value={id} />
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
