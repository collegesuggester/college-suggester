"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  Children,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { cn } from "@/lib/cn";

const LESS_MOTION = "(prefers-reduced-motion: reduce)";

/** Whether the device asks for less motion, kept up to date. */
function useLessMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(LESS_MOTION);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(LESS_MOTION).matches,
    // The server can't know: render as moving, corrected on hydration.
    () => false,
  );
}

/**
 * A slider that behaves (WAI-ARIA carousel pattern, WCAG 2.2.2):
 * - slides move on their own every `interval` ms, but stop for anyone who
 *   asked their device for less motion, and pause while a pointer is over
 *   the slider or anything in it has keyboard focus;
 * - a Pause / Play button stops it for good, plus previous, next and a dot
 *   per slide;
 * - on phones it is a native swipe (CSS scroll-snap), so it feels like an app;
 * - only the slide on screen can be tabbed into (`inert` on the others), and
 *   a screen reader hears a new slide only when the person moved it.
 *
 * The slides themselves are rendered on the server and passed in as children.
 */
export function Carousel({
  children,
  label,
  slideLabels,
  dotLabels,
  controls,
  interval = 6000,
}: {
  children: ReactNode;
  /** The slider's name, e.g. "Highlights". */
  label: string;
  /** Per slide, e.g. "Slide 1 of 4". */
  slideLabels: string[];
  /** Per dot, e.g. "Go to slide 1". */
  dotLabels: string[];
  controls: { previous: string; next: string; pause: string; play: string };
  interval?: number;
}) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  // The person's own choice wins; until they make one, less motion means still.
  const [choice, setChoice] = useState<"auto" | "play" | "pause">("auto");
  const lessMotion = useLessMotion();
  const playing = choice === "play" || (choice === "auto" && !lessMotion);

  // While a button is gliding the track to a slide, the scroll events on the
  // way report the slides it passes; following them made a quick second tap
  // count from the wrong slide. So they're ignored until it arrives (or a
  // second later, in case a swipe took over).
  const gliding = useRef<{ target: number; until: number } | null>(null);

  const goTo = useCallback(
    (next: number) => {
      const track = trackRef.current;
      if (!track) return;
      const target = (next + count) % count;
      const reduced = window.matchMedia(LESS_MOTION).matches;
      gliding.current = reduced ? null : { target, until: Date.now() + 1000 };
      // Scrolls the slider only, never the page.
      track.scrollTo({
        left: target * track.clientWidth,
        behavior: reduced ? "auto" : "smooth",
      });
      setIndex(target);
    },
    [count],
  );

  // Swiping moves the track: follow where it settles.
  const onScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const current = Math.round(track.scrollLeft / track.clientWidth);
    const glide = gliding.current;
    if (glide) {
      if (current === glide.target || Date.now() > glide.until) {
        gliding.current = null;
      }
      if (current !== glide.target && Date.now() <= glide.until) return;
    }
    setIndex((value) => (value === current ? value : current));
  }, []);

  // The next slide after `interval`, restarted whenever the slide changes,
  // so a slide someone just chose gets its full time on screen.
  useEffect(() => {
    if (!playing || held || count < 2) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") goTo(index + 1);
    }, interval);
    return () => window.clearTimeout(timer);
  }, [playing, held, index, interval, count, goTo]);

  if (count === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className="relative"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setHeld(false);
        }
      }}
    >
      <div
        ref={trackRef}
        onScroll={onScroll}
        aria-live={playing ? "off" : "polite"}
        className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain rounded-3xl [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, position) => (
          <div
            key={position}
            role="group"
            aria-roledescription="slide"
            aria-label={slideLabels[position]}
            inert={position !== index}
            className="w-full shrink-0 snap-start snap-always"
          >
            {slide}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex items-center justify-between gap-3 px-5 sm:bottom-5 sm:px-8 lg:px-12">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-navy-950/40 px-2 py-1.5 ring-1 ring-white/15 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setChoice(playing ? "pause" : "play")}
              aria-label={playing ? controls.pause : controls.play}
              className="flex size-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
            >
              {playing ? (
                <Pause aria-hidden="true" className="size-4" />
              ) : (
                <Play aria-hidden="true" className="size-4" />
              )}
            </button>
            {slides.map((_, position) => (
              <button
                key={position}
                type="button"
                onClick={() => goTo(position)}
                aria-label={dotLabels[position]}
                aria-current={position === index ? "true" : undefined}
                className="flex size-8 items-center justify-center"
              >
                <span
                  className={cn(
                    "block h-2 rounded-full transition-all duration-300",
                    position === index
                      ? "w-6 bg-gold-400"
                      : "w-2 bg-white/50 hover:bg-white/80",
                  )}
                />
              </button>
            ))}
          </div>

          {/* Phones swipe (and have the dots), so the arrows come in from sm. */}
          <div className="pointer-events-auto hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label={controls.previous}
              className="flex size-10 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              aria-label={controls.next}
              className="flex size-10 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
