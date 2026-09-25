"use client";

import { useActionState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type HomepageState,
  moveSection,
  setSectionVisible,
} from "@/lib/content/homepage-actions";

/** One homepage section: what it is, shown or hidden, and earlier / later. */
export function SectionRow({
  sectionKey,
  title,
  body,
  visible,
  first,
  last,
}: {
  sectionKey: string;
  title: string;
  body: string;
  visible: boolean;
  first: boolean;
  last: boolean;
}) {
  const [visibleState, visibleAction, toggling] = useActionState<
    HomepageState,
    FormData
  >(setSectionVisible, { status: "idle" });
  const [, moveAction, moving] = useActionState<HomepageState, FormData>(
    moveSection,
    { status: "idle" },
  );

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3">
      <div className="min-w-0">
        <p className="font-medium text-ink">
          {title}{" "}
          {visible ? (
            <Badge tone="green">Shown</Badge>
          ) : (
            <Badge tone="gray">Hidden</Badge>
          )}
        </p>
        <p className="text-sm text-gray-600">{body}</p>
        {visibleState.status === "error" && (
          <p role="alert" className="text-sm text-red-700">
            {visibleState.message}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <form action={moveAction} className="flex gap-1">
          <input type="hidden" name="key" value={sectionKey} />
          <Button
            type="submit"
            name="direction"
            value="up"
            variant="ghost"
            size="sm"
            disabled={first || moving}
            aria-label={`Move “${title}” up`}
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
            aria-label={`Move “${title}” down`}
          >
            ↓
          </Button>
        </form>
        <form action={visibleAction}>
          <input type="hidden" name="key" value={sectionKey} />
          <input
            type="hidden"
            name="visible"
            value={visible ? "false" : "true"}
          />
          <Button type="submit" variant="outline" size="sm" loading={toggling}>
            {visible ? "Hide" : "Show"}
          </Button>
        </form>
      </div>
    </li>
  );
}
