import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Use "localhost", not "127.0.0.1": Next.js's URL helper renames 127.0.0.1 to
// localhost, so a server bound to 127.0.0.1 treats next-intl's internal rewrite
// (/ -> /en) as a different site and fails. Production binds 0.0.0.0 (Docker),
// which is not affected (verified).
const HOST = "localhost";
const baseURL = `http://${HOST}:${PORT}`;
const isCI = Boolean(process.env.CI);

/**
 * End-to-end tests run in real browsers against the production build
 * (the same standalone server we deploy), mobile first.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  ...(isCI ? { workers: 1 } : {}),
  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    // Only starts the already-built production server (~1s). The build runs
    // before Playwright (npm run test:e2e = build + test; CI builds in its own step),
    // which is far more reliable than building inside the web-server step.
    command: "npm start",
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 60_000,
    env: {
      PORT: String(PORT),
      HOSTNAME: HOST,
      // The tests submit many enquiries from one address on purpose.
      LEAD_RATE_LIMIT: "1000",
      SIGN_IN_RATE_LIMIT: "1000",
      PARTNER_APPLY_RATE_LIMIT: "1000",
    },
  },
});
