import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Shared pieces of the sign-in and password forms (admin and partner), so
 * every one of them looks and behaves the same.
 */

/** A text input with room for an icon at the start (see InputIcon). */
export const authInputClasses =
  "peer block min-h-12 w-full rounded-lg border border-gray-300 bg-white ps-11 pe-3 text-[15px] text-gray-900 shadow-xs transition-[border-color,box-shadow] duration-150 placeholder:text-gray-400 hover:border-gray-400 focus:border-primary-600 focus:ring-4 focus:ring-primary-100 focus:outline-none";

export const authLabelClasses = "block text-sm font-medium text-gray-700";

/**
 * The icon inside an input. Placed after the input in the markup so it can
 * turn blue while the input has focus (Tailwind's `peer`).
 */
export function InputIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 start-0 flex w-11 items-center justify-center text-gray-400 transition-colors peer-focus:text-primary-600 [&>svg]:size-[18px]"
    >
      {children}
    </span>
  );
}

const ALERT_TONES = {
  error: { box: "border-red-100 bg-red-50 text-red-800", Icon: CircleAlert },
  success: {
    box: "border-green-100 bg-green-50 text-green-800",
    Icon: CircleCheck,
  },
  info: {
    box: "border-primary-100 bg-primary-50 text-primary-900",
    Icon: Info,
  },
} as const;

/** A message under a form: an error is announced at once, the rest politely. */
export function FormAlert({
  tone = "error",
  children,
  className,
}: {
  tone?: keyof typeof ALERT_TONES;
  children: ReactNode;
  className?: string;
}) {
  const { box, Icon } = ALERT_TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border p-3 text-sm leading-relaxed",
        box,
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
