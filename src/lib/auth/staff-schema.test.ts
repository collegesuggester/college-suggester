import { describe, expect, it } from "vitest";

import { parseStaff, suspendBlocker } from "./staff-schema";

describe("parseStaff", () => {
  it("reads a name, an email and one of the two everyday roles", () => {
    expect(
      parseStaff({
        name: " Asha Rao ",
        email: " Asha@Example.IN ",
        role: "content_editor",
      }),
    ).toEqual({
      ok: true,
      values: {
        name: "Asha Rao",
        email: "asha@example.in",
        role: "content_editor",
      },
    });
  });

  it("never creates a Super Admin or a partner from the form", () => {
    for (const role of ["super_admin", "partner", "student", ""]) {
      const result = parseStaff({ name: "Asha", email: "a@b.in", role });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.role).toMatch(/Choose a role/);
    }
  });

  it("needs a name and a real email", () => {
    const result = parseStaff({ name: "", email: "nope", role: "admin" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toMatch(/name/);
      expect(result.errors.email).toMatch(/valid email/);
    }
  });
});

describe("suspendBlocker", () => {
  it("stops anyone suspending themselves or a Super Admin", () => {
    expect(
      suspendBlocker({ actorId: "a", targetId: "a", targetRole: "admin" }),
    ).toMatch(/own account/);
    expect(
      suspendBlocker({
        actorId: "a",
        targetId: "b",
        targetRole: "super_admin",
      }),
    ).toMatch(/Super Admin/);
    expect(
      suspendBlocker({ actorId: "a", targetId: "b", targetRole: "admin" }),
    ).toBeNull();
  });
});
