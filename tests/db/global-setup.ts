import { execSync } from "node:child_process";

import pg from "pg";

import { databaseName, testDatabaseUrl } from "./test-database";

/**
 * Runs once before the database tests:
 * 1. creates the test database if it doesn't exist,
 * 2. wipes it and applies every migration (exactly like a fresh production database),
 * 3. runs the real seed script.
 * Safety: refuses to touch any database whose name doesn't end in "_test".
 */
export default async function setup() {
  const url = testDatabaseUrl();
  const name = databaseName(url);
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error(
      `Refusing to reset "${name}": test database names must end in "_test".`,
    );
  }

  const maintenance = new URL(url);
  maintenance.pathname = "/postgres";
  maintenance.search = "";
  const client = new pg.Client({ connectionString: maintenance.toString() });
  await client.connect();
  try {
    const found = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [name],
    );
    if (found.rowCount === 0) {
      await client.query(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await client.end();
  }

  const env = { ...process.env, DATABASE_URL: url, NODE_ENV: "test" as const };
  execSync("npx prisma migrate reset --force", { env, stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "inherit" });
}
