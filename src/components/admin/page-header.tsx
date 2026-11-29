import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * The top of every admin and partner page: the section's icon, its title
 * (the page's one <h1>), a line about it, and the page's main actions.
 */
export function PageHeader({
  icon: Icon,
  title,
  eyebrow,
  description,
  actions,
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  /** A short line above the title, e.g. a greeting. */
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Buttons and links on the right (below the title on phones). */
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-x-6 gap-y-4",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-primary-600 to-primary-800 text-white shadow-glow">
          <Icon aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-sm font-medium text-primary-700">{eyebrow}</p>
          )}
          <h1 className="text-2xl leading-tight font-bold text-ink">{title}</h1>
          {description && (
            <div className="mt-1 text-sm text-gray-600">{description}</div>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

/** The button look for links in a page header's actions. */
export const headerActionClasses = {
  primary:
    "inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary-700 px-3.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-primary-800",
  secondary:
    "inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:border-primary-200 hover:bg-primary-50 hover:text-primary-700",
} as const;
