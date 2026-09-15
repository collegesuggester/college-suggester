import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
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
