import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * The top of an inner page (universities, courses, compare, plans…): the
 * brand gradient from the homepage hero, a white title, the gold accent bar
 * and an optional intro, so every page opens the same way. The title is the
 * page's one h1.
 */
export function PageHero({
  title,
  intro,
  above,
  children,
  centered = false,
}: {
  title: string;
  intro?: string;
  /** Small links above the title, e.g. breadcrumbs ("← All courses"). */
  above?: ReactNode;
  /** Anything under the intro (a count, badges, a button). */
  children?: ReactNode;
  centered?: boolean;
}) {
  return (
    <section className="relative isolate overflow-hidden text-white bg-hero">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
      <div
        className={cn(
          "container-page py-10 sm:py-14",
          centered && "text-center",
        )}
      >
        {above && (
          <div className="mb-4 text-sm text-primary-100 [&_a]:-my-2.5 [&_a]:inline-block [&_a]:py-2.5 [&_a]:font-medium [&_a]:text-white [&_a:hover]:underline">
            {above}
          </div>
        )}
        <h1 className="text-3xl font-bold text-balance text-white sm:text-4xl">
          {title}
        </h1>
        <span
          aria-hidden="true"
          className={cn(
            "mt-4 block h-1.5 w-20 rounded-full bg-linear-to-r from-gold-300 to-gold-500",
            centered && "mx-auto",
          )}
        />
        {intro && (
          <p
            className={cn(
              "mt-4 max-w-2xl text-lg text-primary-100",
              centered && "mx-auto",
            )}
          >
            {intro}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}
