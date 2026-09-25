"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type MenuState,
  moveMenuItem,
  renameMenuItem,
  setMenuItemVisible,
} from "@/lib/content/menu-actions";

import { inputClasses } from "../../form-parts";

function Message({ state }: { state: MenuState }) {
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

/** One link: its words, where it goes, shown or hidden, earlier or later. */
export function MenuItemRow({
  id,
  label,
  target,
  visible,
  first,
  last,
}: {
  id: string;
  label: string;
  target: string;
  visible: boolean;
  first: boolean;
  last: boolean;
}) {
  const [renameState, renameAction, renaming] = useActionState<
    MenuState,
    FormData
  >(renameMenuItem, { status: "idle" });
  const [visibleState, visibleAction, toggling] = useActionState<
    MenuState,
    FormData
  >(setMenuItemVisible, { status: "idle" });
  const [moveState, moveAction, moving] = useActionState<MenuState, FormData>(
    moveMenuItem,
    { status: "idle" },
  );

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form
          action={renameAction}
          onSubmit={keepValuesOnSubmit(renameAction)}
          className="flex min-w-0 flex-1 flex-wrap items-end gap-2"
        >
          <input type="hidden" name="id" value={id} />
          <div className="min-w-48 flex-1">
            <label
              htmlFor={`label-${id}`}
              className="block text-sm font-medium text-gray-700"
            >
              Words{" "}
              {visible ? (
                <Badge tone="green">Shown</Badge>
              ) : (
                <Badge tone="gray">Hidden</Badge>
              )}
            </label>
            <input
              id={`label-${id}`}
              name="label"
              type="text"
              maxLength={40}
              defaultValue={label}
              className={`${inputClasses} mt-1`}
            />
            <p className="mt-0.5 text-xs text-gray-500">Goes to {target}</p>
          </div>
          <Button type="submit" variant="outline" size="sm" loading={renaming}>
            Rename
          </Button>
        </form>

        <div className="flex items-center gap-1">
          <form action={moveAction} className="flex gap-1">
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
          <form action={visibleAction}>
            <input type="hidden" name="id" value={id} />
            <input
              type="hidden"
              name="visible"
              value={visible ? "false" : "true"}
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={toggling}
            >
              {visible ? "Hide" : "Show"}
            </Button>
          </form>
        </div>
      </div>
      <Message state={renameState} />
      <Message state={visibleState} />
      <Message state={moveState} />
    </li>
  );
}
