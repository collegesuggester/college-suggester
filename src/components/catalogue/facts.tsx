import type { ReactNode } from "react";

export type Fact = { label: string; value: ReactNode };

/**
 * Keeps the facts worth showing. A row whose value is missing disappears
 * completely, rather than becoming a label with a dash after it.
 */
export function facts(items: (Fact | false | null | undefined)[]): Fact[] {
  return items.filter(
    (item): item is Fact => Boolean(item) && Boolean((item as Fact).value),
  );
}

/** Label-and-value pairs as tinted tiles, in columns from tablet width up. */
export function Facts({ items }: { items: Fact[] }) {
  if (items.length === 0) return null;

  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl bg-surface-alt px-4 py-3">
          <dt className="text-sm text-gray-500">{item.label}</dt>
          <dd className="mt-0.5 font-semibold text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
