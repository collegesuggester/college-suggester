import { describe, expect, it } from "vitest";

import { clientIp } from "./client-ip";

describe("clientIp", () => {
  it("prefers Cloudflare's header", () => {
    const headers = new Headers({
      "cf-connecting-ip": "203.0.113.7",
      "x-forwarded-for": "198.51.100.1",
    });
    expect(clientIp(headers)).toBe("203.0.113.7");
  });

  it("takes the first hop of X-Forwarded-For", () => {
    const headers = new Headers({
      "x-forwarded-for": "198.51.100.1, 10.0.0.2",
    });
    expect(clientIp(headers)).toBe("198.51.100.1");
  });

  it("says unknown when there is nothing to go on", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
