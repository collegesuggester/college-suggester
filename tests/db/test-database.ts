import "dotenv/config";

/**
 * Address of the TEST database: TEST_DATABASE_URL if set, otherwise
 * DATABASE_URL with "_test" added to the database name
 * (college_suggester -> college_suggester_test). Never the development database.
 */
export function testDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) {
    return process.env.TEST_DATABASE_URL;
  }
  const base = process.env.DATABASE_URL;
  if (!base) {
    throw new Error("DATABASE_URL is not set (see .env.example).");
  }
  const url = new URL(base);
  const name = url.pathname.slice(1);
  url.pathname = `/${name.endsWith("_test") ? name : `${name}_test`}`;
  return url.toString();
}

/** Database name from a connection URL. */
export function databaseName(connectionString: string): string {
  return decodeURIComponent(new URL(connectionString).pathname.slice(1));
}
