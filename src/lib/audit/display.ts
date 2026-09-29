/**
 * Turning a stored audit entry's `changes` into rows a person can read on the
 * Activity page (A22). Pure, so it is unit-tested.
 */

import { fieldWords } from "./changes";

export type ChangeRow =
  | { kind: "change"; field: string; from: string; to: string }
  | { kind: "fact"; field: string; value: string };

/** "totalFeeMax" → "Total fee max"; "nirf_rank" → "Nirf rank". */
export function fieldLabel(key: string): string {
  const words = fieldWords(key);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** How a stored value reads: empty is a dash, a list is comma-separated. */
export function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) {
    return value.length === 0 ? "—" : value.map(displayValue).join(", ");
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function isChange(value: unknown): value is { from: unknown; to: unknown } {
  return (
    typeof value === "object" &&
    value !== null &&
    "from" in value &&
    "to" in value &&
    Object.keys(value).length === 2
  );
}

export function changeRows(changes: unknown): ChangeRow[] {
  if (typeof changes !== "object" || changes === null) return [];
  return Object.entries(changes).map(([key, value]) =>
    isChange(value)
      ? {
          kind: "change",
          field: fieldLabel(key),
          from: displayValue(value.from),
          to: displayValue(value.to),
        }
      : { kind: "fact", field: fieldLabel(key), value: displayValue(value) },
  );
}
