import { describe, expect, it } from "vitest";

import { assertWipeable, databaseNameOf, e2eDatabaseUrl } from "./e2e-database";

const DEV =
  "postgresql://college_suggester:secret@localhost:5432/college_suggester?schema=public";

describe("e2eDatabaseUrl", () => {
  it("adds _e2e to the development database's name", () => {
    const url = e2eDatabaseUrl({ DATABASE_URL: DEV });
    expect(databaseNameOf(url)).toBe("college_suggester_e2e");
  });

  it("keeps the same server, user and options", () => {
    const url = new URL(e2eDatabaseUrl({ DATABASE_URL: DEV }));
    expect(url.host).toBe("localhost:5432");
    expect(url.username).toBe("college_suggester");
    expect(url.searchParams.get("schema")).toBe("public");
  });

  it("doesn't add the suffix twice", () => {
    const url = e2eDatabaseUrl({
      DATABASE_URL: DEV.replace(
        "/college_suggester?",
        "/college_suggester_e2e?",
      ),
    });
    expect(databaseNameOf(url)).toBe("college_suggester_e2e");
  });

  it("uses E2E_DATABASE_URL when it is set", () => {
    const own = "postgresql://u:p@db.local:5432/other_e2e";
    expect(e2eDatabaseUrl({ DATABASE_URL: DEV, E2E_DATABASE_URL: own })).toBe(
      own,
    );
  });

  it("says what is missing when nothing is set", () => {
    expect(() => e2eDatabaseUrl({})).toThrow(/DATABASE_URL is not set/);
  });
});

describe("assertWipeable", () => {
  it("allows the browser-test database", () => {
    expect(
      assertWipeable("postgresql://u:p@localhost/college_suggester_e2e"),
    ).toBe("college_suggester_e2e");
  });

  it.each([
    "college_suggester", // the development database
    "college_suggester_test", // the database tests' own
    "college_suggester_e2e_backup",
    "postgres",
    "College_Suggester_E2E",
  ])("refuses to wipe %s", (name) => {
    expect(() => assertWipeable(`postgresql://u:p@localhost/${name}`)).toThrow(
      /Refusing to rebuild/,
    );
  });
});
