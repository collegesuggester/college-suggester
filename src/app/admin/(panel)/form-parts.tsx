import type { ReactNode } from "react";

/** Shared pieces of the admin panel's long forms. */

export const inputClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500 aria-[invalid=true]:border-red-600";

export const textareaClasses = `${inputClasses} py-2`;

/** A titled group of fields, two columns from tablet width up. */
export function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <legend className="px-1 font-heading font-semibold text-ink">
        {title}
      </legend>
      {hint && <p className="mb-3 text-sm text-gray-600">{hint}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export type FieldInputProps = {
  id: string;
  name: string;
  defaultValue: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
};

/**
 * A label, an optional hint, the input, and its error — wired together so a
 * screen reader announces the hint and the error with the field.
 */
export function Field({
  name,
  idPrefix,
  label,
  hint,
  error,
  defaultValue,
  wide = false,
  input,
}: {
  name: string;
  idPrefix: string;
  label: string;
  hint?: string;
  error?: string;
  defaultValue: string;
  wide?: boolean;
  input: (props: FieldInputProps) => ReactNode;
}) {
  const id = `${idPrefix}-${name}`;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-gray-500">
          {hint}
        </p>
      )}
      {input({
        id,
        name,
        defaultValue,
        "aria-invalid": Boolean(error),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      })}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** The form's footer: stays in view while scrolling a long form. */
export function StickyActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-gray-200 bg-white/95 px-4 py-3">
      {children}
    </div>
  );
}
