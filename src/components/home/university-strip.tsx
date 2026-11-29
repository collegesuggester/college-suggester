import { University } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { StripUniversity } from "@/lib/catalogue/universities";

/**
 * A slowly moving row of the live colleges along the bottom of the hero,
 * each opening its page: real names only, no figures (TRUST-04).
 *
 * Two copies of the row sit side by side and move by one copy's width, so the
 * loop is seamless; the second copy is hidden from screen readers and can't be
 * tabbed into. It pauses on hover and while a link in it has keyboard focus.
 * For anyone who asked for less motion it doesn't move at all and scrolls by
 * hand instead.
 */
function Row({
  items,
  copy = false,
}: {
  items: StripUniversity[];
  copy?: boolean;
}) {
  return (
    <ul
      aria-hidden={copy || undefined}
      inert={copy}
      className="flex shrink-0 gap-3 pe-3"
    >
      {items.map((item) => (
        <li key={item.slug}>
          <Link
            href={`/universities/${item.slug}`}
            title={item.fullName}
            className="flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 py-1.5 ps-1.5 pe-4 text-white backdrop-blur-sm transition-colors hover:border-gold-300/60 hover:bg-white/20"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white font-heading text-xs font-bold text-primary-700">
              {item.initials}
            </span>
            <span className="leading-tight whitespace-nowrap">
              <span className="block text-sm font-semibold">{item.name}</span>
              {item.location && (
                <span className="block text-xs text-primary-100">
                  {item.location}
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function UniversityStrip({
  items,
  label,
}: {
  items: StripUniversity[];
  label: string;
}) {
  return (
    <div className="border-t border-white/10 bg-navy-950/35 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-[88rem] items-center gap-5 px-4 py-4 sm:px-6 lg:px-10">
        <p className="hidden shrink-0 items-center gap-2 text-sm font-semibold text-gold-300 md:flex">
          <University aria-hidden="true" className="size-5" />
          {label}
        </p>
        <div
          aria-label={label}
          role="region"
          className="group min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)] motion-reduce:overflow-x-auto"
        >
          <div
            className="flex w-max group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused] motion-safe:animate-marquee"
            // About three seconds a college, so a short list doesn't race.
            style={{ animationDuration: `${Math.max(30, items.length * 3)}s` }}
          >
            <Row items={items} />
            <Row items={items} copy />
          </div>
        </div>
      </div>
    </div>
  );
}
