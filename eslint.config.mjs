import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Zod comes from "@/lib/zod", which sets it up to work under the site's
    // Content-Security-Policy (see that file).
    ignores: ["src/lib/zod.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "zod",
              message:
                'Import { z } from "@/lib/zod" instead (CSP-safe setup).',
            },
          ],
        },
      ],
    },
  },
  // Last: turn off stylistic rules that Prettier handles.
  prettier,
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Test output and hand-written docs / design previews:
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "docs/**",
    // Generated Prisma client:
    "src/generated/**",
  ]),
]);

export default eslintConfig;
