import { expect, test } from "@playwright/test";

/**
 * The Content-Security-Policy and security headers (src/lib/security/csp.ts,
 * src/proxy.ts, next.config.ts). A policy that blocks the site's own scripts
 * would break every form and menu, so each page is also checked for CSP
 * violations: in the console, and in Chrome's own security "Issues" (which
 * also catches a refused eval that a library swallowed, as Lighthouse does).
 */

const PAGES = [
  "/",
  "/universities",
  "/admission",
  "/hi",
  "/join-as-partner",
  "/admin/login",
];

test.describe("Security headers", () => {
  test("every page gets a policy with a fresh nonce", async ({ request }) => {
    const first = await request.get("/");
    const second = await request.get("/");
    const csp = first.headers()["content-security-policy"] ?? "";

    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("unsafe-eval");

    const nonce = (value: string) => /'nonce-([^']+)'/.exec(value)?.[1];
    expect(nonce(csp)).toBeTruthy();
    expect(nonce(csp)).not.toBe(
      nonce(second.headers()["content-security-policy"] ?? ""),
    );
  });

  test("the fixed headers are on pages and on build files too", async ({
    request,
    page,
  }) => {
    // A signed-in area page (no language routing) gets them as well.
    const headers = (await request.get("/admin/login")).headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["content-security-policy"]).toContain("nonce-");

    // A JavaScript file from the build.
    await page.goto("/");
    const script = await page
      .locator('script[src*="/_next/static/"]')
      .first()
      .getAttribute("src");
    const asset = await request.get(script!);
    expect(asset.headers()["x-content-type-options"]).toBe("nosniff");
  });

  for (const path of PAGES) {
    test(`${path} runs its scripts with nothing blocked`, async ({ page }) => {
      const violations: string[] = [];
      page.on("console", (message) => {
        if (/Content.Security.Policy|CSP/i.test(message.text())) {
          violations.push(message.text());
        }
      });
      page.on("pageerror", (error) => violations.push(error.message));
      const cdp = await page.context().newCDPSession(page);
      cdp.on("Audits.issueAdded", ({ issue }) => {
        const csp = issue.details.contentSecurityPolicyIssueDetails;
        if (csp) {
          violations.push(
            `${csp.violatedDirective}: ${csp.contentSecurityPolicyViolationType} ${csp.blockedURL ?? ""}`,
          );
        }
      });
      await cdp.send("Audits.enable");

      await page.goto(path);
      await page.waitForLoadState("networkidle");

      // The page's own scripts carry the nonce that its policy names.
      const scripts = await page
        .locator("script[src]")
        .evaluateAll((elements) =>
          elements.map((element) => (element as HTMLScriptElement).nonce),
        );
      expect(scripts.length).toBeGreaterThan(0);
      expect(scripts.every((nonce) => nonce.length > 0)).toBe(true);

      expect(violations).toEqual([]);
    });
  }
});
