import {
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { type Tone, TONES } from "./tones";

/**
 * One headline number (a KPI tile): an icon, what is counted, the figure,
 * and an optional note. With `href` the whole card opens the list behind the
 * number.
 *
 * Markup: a term and its value (<dt>/<dd>) inside a StatGrid (<dl>), so a
 * screen reader announces "Leads today, 12". The link sits on the label and
 * stretches over the card, so the whole card is clickable without putting a
 * <dt> inside a link. The icon row comes first on screen but after the label
 * in the markup (CSS order), keeping label then value in the reading order.
 *
 * `attention` marks a number that means work waiting. Above zero the card
 * turns amber and says "Needs attention"; at zero it says "All clear". The
 * words always come with the colour and an icon, never the colour alone.
 */
export function StatCard({
  icon: Icon,
  label,
  value,
  display,
  note,
  href,
  tone = "blue",
  attention = false,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  /** Shown instead of the number, e.g. an amount in rupees. */
  display?: string;
  note?: string;
  href?: string;
  tone?: Tone;
  attention?: boolean;
}) {
  const waiting = attention && value > 0;

  return (
    <div
      className={cn(
        "group relative flex h-full min-w-0 flex-col rounded-2xl border bg-white p-4 shadow-xs sm:p-5",
        waiting ? "border-amber-500/40 bg-amber-50/40" : "border-gray-200/80",
        href &&
          "transition-[transform,box-shadow,border-color] duration-200 focus-within:ring-2 focus-within:ring-primary-500 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lift",
      )}
    >
      <dt className="order-2 mt-4 text-sm font-medium text-gray-600">
        {href ? (
          <Link
            href={href as Route}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </dt>

      <dd className="order-1 flex items-start justify-between gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl ring-1",
            waiting ? TONES.amber : TONES[tone],
          )}
        >
          <Icon className="size-5" />
        </span>
        {attention ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
              waiting
                ? "bg-amber-100 text-amber-800"
                : "bg-green-50 text-green-700",
            )}
          >
            {waiting ? (
              <CircleAlert aria-hidden="true" className="size-3.5" />
            ) : (
              <CircleCheck aria-hidden="true" className="size-3.5" />
            )}
            {/* Phones: the icon shows, the words stay for screen readers. */}
            <span className="max-sm:sr-only">
              {waiting ? "Needs attention" : "All clear"}
            </span>
          </span>
        ) : (
          href && (
            <ArrowUpRight
              aria-hidden="true"
              className="size-5 text-gray-300 transition-colors group-hover:text-primary-600"
            />
          )
        )}
      </dd>

      <dd className="order-3 mt-1 text-2xl leading-none font-bold [overflow-wrap:anywhere] text-ink tabular-nums sm:text-3xl">
        {display ?? value.toLocaleString("en-IN")}
      </dd>
      {note && <dd className="order-4 mt-2 text-xs text-gray-500">{note}</dd>}
    </div>
  );
}

/** A responsive grid of stat cards: one description list, a card per term. */
export function StatGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 [&>*]:min-w-0",
        className,
      )}
    >
      {children}
    </dl>
  );
}
