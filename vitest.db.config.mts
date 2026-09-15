import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Database tests (npm run test:db): run against a separate "_test" database that
// tests/db/global-setup.ts wipes, migrates and seeds before every run.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    globalSetup: ["./tests/db/global-setup.ts"],
    // Test files share one database: run them one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
});
