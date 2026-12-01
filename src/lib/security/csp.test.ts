import { describe, expect, it } from "vitest";

import { buildCsp, createNonce, SECURITY_HEADERS } from "./csp";

function directive(csp: string, name: string): string[] {
  const found = csp.split("; ").find((part) => part.startsWith(`${name} `));
  return found ? found.split(" ").slice(1) : [];
}

describe("buildCsp", () => {
  const csp = buildCsp({ nonce: "abc123==", isDev: false });

  it("runs only scripts carrying this request's nonce, and what they load", () => {
    expect(directive(csp, "script-src")).toEqual([
      "'self'",
      "'nonce-abc123=='",
      "'strict-dynamic'",
    ]);
  });

  it("never allows eval or inline scripts in production", () => {
    expect(csp).not.toContain("unsafe-eval");
    expect(directive(csp, "script-src")).not.toContain("'unsafe-inline'");
  });

  it("allows eval in development only, for React's error overlay", () => {
    expect(
      directive(buildCsp({ nonce: "n", isDev: true }), "script-src"),
    ).toContain("'unsafe-eval'");
  });

  it("blocks plugins, base-tag tricks, outside forms and framing", () => {
    expect(directive(csp, "object-src")).toEqual(["'none'"]);
    expect(directive(csp, "base-uri")).toEqual(["'self'"]);
    expect(directive(csp, "form-action")).toEqual(["'self'"]);
    expect(directive(csp, "frame-ancestors")).toEqual(["'self'"]);
  });

  it("lets the bot check and the tracking tags do their job", () => {
    expect(directive(csp, "frame-src")).toContain(
      "https://challenges.cloudflare.com",
    );
    expect(directive(csp, "connect-src")).toContain(
      "https://*.google-analytics.com",
    );
    expect(directive(csp, "connect-src")).toContain("https://www.facebook.com");
  });

  it("lets Firebase send students' sign-in codes, behind Google's reCAPTCHA", () => {
    expect(directive(csp, "connect-src")).toEqual(
      expect.arrayContaining([
        "https://identitytoolkit.googleapis.com",
        "https://securetoken.googleapis.com",
      ]),
    );
    expect(directive(csp, "frame-src")).toContain(
      "https://www.google.com/recaptcha/",
    );
    // Loaded by our own code ('strict-dynamic'): script-src stays closed.
    expect(directive(csp, "script-src").join(" ")).not.toMatch(
      /google|firebase/,
    );
  });

  it("lets Razorpay's payment window open, and nothing else of theirs", () => {
    expect(directive(csp, "frame-src")).toEqual(
      expect.arrayContaining([
        "https://api.razorpay.com",
        "https://checkout.razorpay.com",
      ]),
    );
    expect(directive(csp, "connect-src")).toContain("https://api.razorpay.com");
    // Its script is allowed by 'strict-dynamic' (our own code loads it), so
    // no host is ever added to script-src.
    expect(directive(csp, "script-src").join(" ")).not.toContain("razorpay");
  });
});

describe("createNonce", () => {
  it("is fresh every time and at least 128 bits", () => {
    const a = createNonce();
    const b = createNonce();
    expect(a).not.toBe(b);
    expect(atob(a)).toHaveLength(16);
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });
});

describe("SECURITY_HEADERS", () => {
  it("includes the standard set", () => {
    const keys = SECURITY_HEADERS.map((header) => header.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "X-Content-Type-Options",
        "X-Frame-Options",
        "Referrer-Policy",
        "Permissions-Policy",
      ]),
    );
  });
});
