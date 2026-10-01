/**
 * The database the browser tests run against.
 *
 * Browser tests create leads, partners and applications as they go. Pointed
 * at the development database, they filled it with made-up students — a
 * search for "Kaushal" showed six "Kaushal Order…" rows nobody had entered.
 * So they get a database of their own, rebuilt before every run: the same
 * data every time, and the development database is left alone.
 *
 * Address: E2E_DATABASE_URL if set, otherwise DATABASE_URL with "_e2e" added
 * to the database name (college_suggester → college_suggester_e2e). Pure, so
 * the safety rule below is unit-tested.
 */

const E2E_SUFFIX = "_e2e";

/**
 * Where the e2e server keeps uploaded images: never the development
 * uploads. A fixed name, so the clean-up can't be pointed anywhere else.
 */
export const E2E_UPLOADS_DIR = ".e2e-uploads";

/** Student sign-in codes from the "log" sender, read by the browser tests. */
export const E2E_OTP_FILE = ".e2e-otp/codes.jsonl";

/** Only a database named like this may be wiped by the test run. */
const E2E_NAME = /^[a-z0-9_]+_e2e$/;

export function e2eDatabaseUrl(
  env: Record<string, string | undefined>,
): string {
  if (env.E2E_DATABASE_URL) return env.E2E_DATABASE_URL;

  const base = env.DATABASE_URL;
  if (!base) {
    throw new Error("DATABASE_URL is not set (see .env.example).");
  }

  const url = new URL(base);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = `/${name.endsWith(E2E_SUFFIX) ? name : `${name}${E2E_SUFFIX}`}`;
  return url.toString();
}

export function databaseNameOf(connectionString: string): string {
  return decodeURIComponent(new URL(connectionString).pathname.slice(1));
}

/**
 * Throws unless the database is clearly a throwaway test one. The run drops
 * and recreates it, so a typo in E2E_DATABASE_URL must never reach the
 * development database, the "_test" one, or anything else on the machine.
 */
export function assertWipeable(connectionString: string): string {
  const name = databaseNameOf(connectionString);
  if (!E2E_NAME.test(name)) {
    throw new Error(
      `Refusing to rebuild "${name}": the browser-test database's name must end in "${E2E_SUFFIX}".`,
    );
  }
  return name;
}
