import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/cn";

/**
 * Small status label (docs/05-design-system.md §Badge). All tone pairs pass
 * WCAG AA contrast. Meaning comes from the text, never from colour alone.
 */
export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs leading-normal font-medium whitespace-nowrap",
  {
    variants: {
      tone: {
        green: "bg-green-100 text-green-800",
        blue: "bg-primary-100 text-primary-800",
        amber: "bg-amber-100 text-amber-800",
        gray: "bg-gray-100 text-gray-800",
        violet: "bg-violet-100 text-violet-800",
        sky: "bg-sky-100 text-sky-800",
        indigo: "bg-indigo-100 text-indigo-800",
        solid: "bg-primary-700 text-white",
        "solid-green": "bg-green-700 text-white",
      },
    },
    defaultVariants: {
      tone: "gray",
    },
  },
);

export type BadgeProps = ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /** Coloured dot before the text (lead statuses, Live / Hidden). */
    dot?: boolean;
  };

export function Badge({
  tone,
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone }), className)} {...props}>
      {dot && (
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full bg-current"
        />
      )}
      {children}
    </span>
  );
}
