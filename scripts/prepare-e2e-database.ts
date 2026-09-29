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
import { rm } from "node:fs/promises";
import path from "node:path";

import pg from "pg";

import {
  assertWipeable,
  E2E_UPLOADS_DIR,
  e2eDatabaseUrl,
} from "../src/lib/db/e2e-database";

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
    try {
      await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    } catch (error) {
      // 42501: someone else holds a connection we may not close — usually
      // pgAdmin, signed in as the "postgres" administrator.
      if ((error as { code?: string }).code === "42501") {
        throw new Error(
          `Another program is connected to "${name}" as a different database user, ` +
            `usually pgAdmin. In pgAdmin, right-click "${name}" → Disconnect Database ` +
            `(or close pgAdmin), then run the tests again.`,
        );
      }
      throw error;
    }
    await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }

  // Each step runs with this same Node and the project's own packages. Not
  // npx: it can stop to ask the npm registry first, and on a slow connection
  // that turned a rebuild of seconds into twenty minutes. Tests shouldn't need
  // the internet.
  // CHECKPOINT_DISABLE: Prisma's CLI otherwise asks prisma.io whether an
  // update exists, one more thing that can stall on a slow connection.
  const env = { ...process.env, DATABASE_URL: url, CHECKPOINT_DISABLE: "1" };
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

  // Images uploaded by the last run go with its data.
  await rm(path.join(process.cwd(), E2E_UPLOADS_DIR), {
    recursive: true,
    force: true,
  });

  node([prismaCli, "migrate", "deploy"]);
  node(["--import", "tsx", "prisma/seed.ts"]);
  node(["--import", "tsx", "prisma/fixtures.ts"]);

  console.log(`Browser-test database "${name}" rebuilt.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
