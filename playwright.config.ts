import "dotenv/config";

import { defineConfig, devices } from "@playwright/test";

import { e2eDatabaseUrl } from "./src/lib/db/e2e-database";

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
    // Rebuilds the browser tests' own database (college_suggester_e2e), then
    // starts the already-built production server. The tests create leads and
    // partners as they go; with their own database that data never shows up
    // in the development database, and every run starts from the same place.
    // The build runs before Playwright (npm run test:e2e = build + test; CI
    // builds in its own step), which is far more reliable than building here.
    // Plain node, not npx: npx may wait on the npm registry (see the script).
    command:
      "node --import tsx scripts/prepare-e2e-database.ts && node .next/standalone/server.js",
    url: baseURL,
    // Always a fresh server: reusing one would skip the database rebuild and
    // could be serving an older build.
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      PORT: String(PORT),
      HOSTNAME: HOST,
      DATABASE_URL: e2eDatabaseUrl(process.env),
      // The tests submit many enquiries from one address on purpose.
      LEAD_RATE_LIMIT: "1000",
      SIGN_IN_RATE_LIMIT: "1000",
      PARTNER_APPLY_RATE_LIMIT: "1000",
    },
  },
});
