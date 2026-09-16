import { describe, expect, it } from "vitest";

import { createRateLimiter } from "./rate-limit";

function limiterAt(start: number) {
  let clock = start;
  const limiter = createRateLimiter({
    limit: 3,
    windowMs: 60_000,
    now: () => clock,
  });
  return { limiter, advance: (ms: number) => (clock += ms) };
}

describe("createRateLimiter", () => {
  it("allows attempts up to the limit", () => {
    const { limiter } = limiterAt(0);

    expect(limiter.check("1.2.3.4").allowed).toBe(true);
    expect(limiter.check("1.2.3.4").allowed).toBe(true);
    expect(limiter.check("1.2.3.4")).toMatchObject({
      allowed: true,
      remaining: 0,
    });
  });

  it("blocks the attempt after the limit and says when to retry", () => {
    const { limiter } = limiterAt(0);
    for (let i = 0; i < 3; i += 1) limiter.check("1.2.3.4");

    expect(limiter.check("1.2.3.4")).toMatchObject({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });
  });

  it("counts each visitor separately", () => {
    const { limiter } = limiterAt(0);
    for (let i = 0; i < 3; i += 1) limiter.check("1.2.3.4");

    expect(limiter.check("5.6.7.8").allowed).toBe(true);
  });

  it("lets a blocked visitor back in once the window passes", () => {
    const { limiter, advance } = limiterAt(0);
    for (let i = 0; i < 4; i += 1) limiter.check("1.2.3.4");

    advance(59_000);
    expect(limiter.check("1.2.3.4").allowed).toBe(false);

    advance(2_000);
    expect(limiter.check("1.2.3.4").allowed).toBe(true);
  });

  it("counts down the seconds left as the window runs out", () => {
    const { limiter, advance } = limiterAt(0);
    for (let i = 0; i < 4; i += 1) limiter.check("1.2.3.4");

    advance(30_000);
    expect(limiter.check("1.2.3.4").retryAfterSeconds).toBe(30);
  });

  it("can be cleared", () => {
    const { limiter } = limiterAt(0);
    for (let i = 0; i < 4; i += 1) limiter.check("1.2.3.4");

    limiter.reset();
    expect(limiter.check("1.2.3.4").allowed).toBe(true);
  });
});
