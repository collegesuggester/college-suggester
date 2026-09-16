/**
 * A small in-memory rate limiter.
 *
 * The site runs as one process on one server, so a shared counter in memory is
 * enough and costs nothing. It resets when the app restarts, which is fine for
 * what it defends against: someone hammering the lead form. It is a speed bump
 * on top of validation and the bot check, not a security boundary.
 *
 * The clock is injectable so the behaviour can be tested without waiting.
 */

export type RateLimitDecision = {
  allowed: boolean;
  /** Attempts left in the current window. */
  remaining: number;
  /** Seconds until the caller may try again; 0 while allowed. */
  retryAfterSeconds: number;
};

export type RateLimiter = {
  check: (key: string) => RateLimitDecision;
  reset: () => void;
};

export function createRateLimiter({
  limit,
  windowMs,
  now = () => Date.now(),
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter {
  const windows = new Map<string, { count: number; expiresAt: number }>();

  /** Stops the map growing without bound on a long-running server. */
  function sweep(currentTime: number) {
    for (const [key, window] of windows) {
      if (window.expiresAt <= currentTime) windows.delete(key);
    }
  }

  return {
    check(key: string): RateLimitDecision {
      const currentTime = now();
      if (windows.size > 5_000) sweep(currentTime);

      const existing = windows.get(key);
      const window =
        existing && existing.expiresAt > currentTime
          ? existing
          : { count: 0, expiresAt: currentTime + windowMs };

      window.count += 1;
      windows.set(key, window);

      const allowed = window.count <= limit;
      return {
        allowed,
        remaining: Math.max(0, limit - window.count),
        retryAfterSeconds: allowed
          ? 0
          : Math.ceil((window.expiresAt - currentTime) / 1000),
      };
    },

    reset() {
      windows.clear();
    },
  };
}
