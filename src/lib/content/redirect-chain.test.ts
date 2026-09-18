import { describe, expect, it } from "vitest";

import { followRedirects, MAX_REDIRECT_HOPS } from "./redirect-chain";

function from(map: Record<string, string>) {
  return (path: string) => map[path];
}

describe("followRedirects", () => {
  it("returns null when there is no redirect", () => {
    expect(followRedirects("/universities/kiit", from({}))).toBeNull();
  });

  it("follows one step", () => {
    expect(
      followRedirects(
        "/universities/old",
        from({ "/universities/old": "/universities/new" }),
      ),
    ).toBe("/universities/new");
  });

  it("goes straight to the end of a chain: renamed, then archived", () => {
    expect(
      followRedirects(
        "/universities/a",
        from({
          "/universities/a": "/universities/b",
          "/universities/b": "/universities/state/odisha",
        }),
      ),
    ).toBe("/universities/state/odisha");
  });

  it("gives up on a loop instead of hanging", () => {
    expect(
      followRedirects(
        "/universities/a",
        from({
          "/universities/a": "/universities/b",
          "/universities/b": "/universities/a",
        }),
      ),
    ).toBeNull();
  });

  it("gives up on a redirect to itself", () => {
    expect(
      followRedirects(
        "/universities/a",
        from({ "/universities/a": "/universities/a" }),
      ),
    ).toBeNull();
  });

  it(`stops after ${MAX_REDIRECT_HOPS} steps`, () => {
    const map: Record<string, string> = {};
    for (let i = 0; i < 20; i++) map[`/p${i}`] = `/p${i + 1}`;
    expect(followRedirects("/p0", from(map))).toBe(`/p${MAX_REDIRECT_HOPS}`);
  });
});
