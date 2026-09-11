// Runs after `next build` (npm "postbuild").
// The standalone server doesn't include static assets by default; copy them in so
// `node .next/standalone/server.js` serves CSS, JS chunks and /public files itself.
// (Behind a CDN these could be served separately instead.)
import { cpSync, existsSync } from "node:fs";

const standalone = ".next/standalone";

if (!existsSync(standalone)) {
  console.error(
    `${standalone} not found - is output: "standalone" set in next.config.ts?`,
  );
  process.exit(1);
}

cpSync(".next/static", `${standalone}/.next/static`, { recursive: true });
if (existsSync("public")) {
  cpSync("public", `${standalone}/public`, { recursive: true });
}

console.log("Copied static assets into .next/standalone");
