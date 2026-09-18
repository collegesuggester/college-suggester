/**
 * Rebuilds the browser-test database from nothing: drop, create, apply every
 * migration, seed, add the made-up test catalogue and accounts.
 *
 * Run by Playwright before it starts the server (see playwright.config.ts),
 * so every run starts from the same data and never touches the development
 * database. Only a database whose name ends in "_e2e" can be rebuilt.
 *
 * Run by hand: npm run db:e2e
 */
import "dotenv/config";

import { execFileSync } from "node:child_process";
import path from "node:path";

import pg from "pg";

import { assertWipeable, e2eDatabaseUrl } from "../src/lib/db/e2e-database";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to rebuild a database with NODE_ENV=production.");
  }

  const url = e2eDatabaseUrl(process.env);
  const name = assertWipeable(url);

  const maintenance = new URL(url);
  maintenance.pathname = "/postgres";
  maintenance.search = "";

  const client = new pg.Client({ connectionString: maintenance.toString() });
  await client.connect();
  try {
    // FORCE: a server left running from an earlier run may still be connected.
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }

  // Each step runs with this same Node and the project's own packages. Not
  // npx: it can stop to ask the npm registry first, and on a slow connection
  // that turned a rebuild of seconds into twenty minutes. Tests shouldn't need
  // the internet.
  const env = { ...process.env, DATABASE_URL: url };
  const node = (args: string[]) =>
    execFileSync(process.execPath, args, {
      env,
      stdio: ["ignore", "ignore", "inherit"],
    });
  const prismaCli = path.join(
    process.cwd(),
    "node_modules",
    "prisma",
    "build",
    "index.js",
  );

  node([prismaCli, "migrate", "deploy"]);
  node(["--import", "tsx", "prisma/seed.ts"]);
  node(["--import", "tsx", "prisma/fixtures.ts"]);

  console.log(`Browser-test database "${name}" rebuilt.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
