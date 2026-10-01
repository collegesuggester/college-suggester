import { describe, expect, it } from "vitest";

import { parseStudentProfile } from "./profile-schema";

describe("parseStudentProfile", () => {
  it("accepts a name, an optional email and a site language", () => {
    expect(
      parseStudentProfile({
        name: "  Asha Kumari ",
        email: "",
        preferredLocale: "hi",
      }),
    ).toEqual({
      ok: true,
      values: { name: "Asha Kumari", email: null, preferredLocale: "hi" },
    });
    expect(
      parseStudentProfile({
        name: "Asha",
        email: "asha@example.com",
        preferredLocale: "or",
      }),
    ).toMatchObject({ ok: true, values: { email: "asha@example.com" } });
  });

  it("explains what is wrong, field by field", () => {
    const result = parseStudentProfile({
      name: "A",
      email: "not-an-email",
      preferredLocale: "en",
    });
    expect(result).toEqual({
      ok: false,
      errors: { name: "error_name", email: "error_email" },
    });
  });

  it("refuses a language the site doesn't have", () => {
    expect(
      parseStudentProfile({ name: "Asha", email: "", preferredLocale: "fr" })
        .ok,
    ).toBe(false);
  });
});
