import "dotenv/config";

import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

import {
  E2E_OTP_FILE,
  E2E_UPLOADS_DIR,
  e2eDatabaseUrl,
} from "./src/lib/db/e2e-database";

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
  // One server handles every browser, and signing in is deliberately heavy
  // (argon2). Playwright's default — half the CPU threads, 8 on a 16-thread
  // laptop — overloaded it when the machine was busy, and tests timed out
  // waiting for a sign-in. Four keeps runs reliable and still quick.
  workers: isCI ? 1 : 4,
  // 10s, not Playwright's default 5s, for each check. The first use of each
  // page loads its code from disk — slow on a laptop whose antivirus scans
  // every newly built file — and a sign-in or save right after a fresh build
  // sometimes took longer than 5s. A broken page still fails, just later.
  expect: { timeout: 10_000 },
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
      // Uploaded test images: their own folder, emptied with the database.
      UPLOADS_DIR: E2E_UPLOADS_DIR,
      // The tests submit many enquiries from one address on purpose.
      LEAD_RATE_LIMIT: "1000",
      SIGN_IN_RATE_LIMIT: "1000",
      PARTNER_APPLY_RATE_LIMIT: "1000",
      // Student sign-in codes go to a file the tests read (e2e/helpers/otp.ts).
      // An absolute path: the standalone server moves into .next/standalone
      // when it starts, so a relative one would land there instead.
      OTP_SENDER: "log",
      OTP_LOG_FILE: path.resolve(E2E_OTP_FILE),
      OTP_RATE_LIMIT: "1000",
      // Plans are bought with the practice gateway: no money moves.
      PAYMENT_GATEWAY: "practice",
      // The morning reminders' address, called as the server's timer would.
      CRON_SECRET: "e2e-cron-secret-0123456789abcdef0123456789",
    },
  },
});
