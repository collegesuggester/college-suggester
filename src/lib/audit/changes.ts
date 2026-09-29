/**
 * What an edit changed, for the audit log (A22): only the fields whose value
 * is different, as { field: { from, to } }.
 *
 * Values are normalised first so the log shows what a person would call a
 * change: a date is its day, a Prisma Decimal is its number, "" and null are
 * both "empty", and the order of a list of tags doesn't matter only when it
 * didn't change. Secrets and personal details are never copied in.
 *
 * Pure, so it is unit-tested.
 */

export type FieldChange = { from: AuditValue; to: AuditValue };
export type AuditValue = string | number | boolean | null | AuditValue[];
export type AuditChanges = Record<string, FieldChange>;

/** Credentials: never in the log, whatever the record. */
export const SECRET_FIELDS: readonly string[] = [
  "password",
  "passwordHash",
  "tokenHash",
  "token",
];

/**
 * A person's identity and free-text notes about them. Left out for leads and
 * partner applications, so a DPDP erase leaves nothing behind in the log.
 */
export const PERSONAL_FIELDS: readonly string[] = [
  "name",
  "fullName",
  "phone",
  "whatsapp",
  "email",
  "altPhone",
  "notes",
  "remarks",
  "note",
  "reason",
];

/** Longest text kept per value: the log is a trail, not a copy of the page. */
export const MAX_TEXT = 300;

function isDecimalLike(value: object): value is { toNumber(): number } {
  return typeof (value as { toNumber?: unknown }).toNumber === "function";
}

export function normalise(value: unknown): AuditValue {
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : value.toISOString().slice(0, 10);
  }
  if (Array.isArray(value)) return value.map(normalise);
  if (typeof value === "object") {
    if (isDecimalLike(value)) return value.toNumber();
    return JSON.stringify(value).slice(0, MAX_TEXT);
  }
  if (typeof value === "string") {
    return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  return String(value);
}

function same(a: AuditValue, b: AuditValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The fields of `after` that differ from `before`. Only keys present in
 * `after` are compared, so a caller passes exactly what the form can change.
 * Keys in `hidden` are reported as changed without their values; keys in
 * `omit` (and every secret) are left out altogether.
 */
export function changedFields(
  before: Record<string, unknown> | null,
  after: Record<string, unknown>,
  options: { hidden?: readonly string[]; omit?: readonly string[] } = {},
): AuditChanges {
  const changes: AuditChanges = {};
  for (const key of Object.keys(after)) {
    if (SECRET_FIELDS.includes(key) || options.omit?.includes(key)) continue;
    const from = normalise(before?.[key]);
    const to = normalise(after[key]);
    if (same(from, to)) continue;
    changes[key] = options.hidden?.includes(key)
      ? {
          from: from === null ? null : "(set)",
          to: to === null ? null : "(changed)",
        }
      : { from, to };
  }
  return changes;
}

/** "totalFeeMax" → "total fee max", for a summary line. */
export function fieldWords(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase()
    .trim();
}

/** "total fee, hostel and 3 more" — for a summary line. */
export function describeFields(changes: AuditChanges, shown = 3): string {
  const keys = Object.keys(changes).map(fieldWords);
  if (keys.length === 0) return "nothing";
  const [only, ...rest] = keys;
  if (rest.length === 0) return only!;
  if (keys.length <= shown) {
    return `${keys.slice(0, -1).join(", ")} and ${rest.at(-1)}`;
  }
  return `${keys.slice(0, shown).join(", ")} and ${keys.length - shown} more`;
}
