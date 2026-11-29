import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { type Tone, TONES } from "./tones";

/** A white card with an icon and a heading: one block of a panel page. */
export function PanelCard({
  id,
  icon: Icon,
  title,
  subtitle,
  action,
  tone = "blue",
  children,
  className,
}: {
  /** Used for the heading's id, so the card is labelled by it. */
  id: string;
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={cn(
        "rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl ring-1",
              TONES[tone],
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h2
              id={`${id}-heading`}
              className="font-heading text-base font-semibold text-ink"
            >
              {title}
            </h2>
            {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** "Nothing here yet", with an icon, a short reason and what to do next. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center",
        className,
      )}
    >
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
        <Icon aria-hidden="true" className="size-7" />
      </span>
      <p className="mt-4 text-lg font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 text-gray-600">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** A small heading over a group of cards on a page. */
export function GroupHeading({
  id,
  icon: Icon,
  children,
}: {
  id: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className="flex items-center gap-2 font-heading text-sm font-semibold tracking-wide text-gray-500 uppercase"
    >
      <Icon aria-hidden="true" className="size-4" />
      {children}
    </h2>
  );
}
