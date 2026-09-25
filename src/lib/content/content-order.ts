/**
 * Moving one item earlier or later in an ordered list the client arranges
 * (homepage sections, FAQs, menu items, plans, testimonials). Pure, so it is
 * unit-tested: the admin's arrows must do exactly what they say, and never
 * lose or duplicate a position.
 */

export type Direction = "up" | "down";

/**
 * Given the ids in their current order, returns the new order after moving
 * `id` one step. Moving the first item up or the last down changes nothing;
 * an unknown id changes nothing.
 */
export function moveId(
  ids: string[],
  id: string,
  direction: Direction,
): string[] {
  const from = ids.indexOf(id);
  if (from === -1) return ids;
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length) return ids;

  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}

/** Positions 0, 1, 2… for the new order: written back as sort_order. */
export function positions(ids: string[]): { id: string; sortOrder: number }[] {
  return ids.map((id, sortOrder) => ({ id, sortOrder }));
}

/** The homepage sections that are the top of the page itself: never moved or hidden. */
export const HOMEPAGE_FIXED_SECTIONS: ReadonlySet<string> = new Set([
  "hero",
  "college_list_form",
]);
