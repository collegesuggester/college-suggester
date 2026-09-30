import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Same "@/..." import alias as tsconfig.json
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    // Each worker builds its own jsdom page. The default (one per CPU thread,
    // 15 here) sometimes failed to start workers at all on a busy laptop;
    // four runs every file reliably in about the same time.
    maxWorkers: 4,
    // Threads, not the default child processes: a new process per test file
    // (71 of them) is scanned by the laptop's security software, and on a
    // busy machine some took over Vitest's fixed 60 s start limit, failing
    // the pre-push check with nothing actually wrong. Threads start in
    // milliseconds; every file, the native argon2 module included, passes.
    pool: "threads",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/generated/**"],
      reporter: ["text", "html"],
    },
  },
});
