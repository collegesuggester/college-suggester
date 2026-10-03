import { describe, expect, it } from "vitest";

import {
  CAPABILITIES,
  can,
  homePathFor,
  isStaff,
  ROLES,
  type Role,
} from "./permissions";

describe("can", () => {
  it("lets a super admin do everything", () => {
    for (const capability of CAPABILITIES) {
      expect(can("super_admin", capability)).toBe(true);
    }
  });

  it("lets an admin run the business but not create staff accounts", () => {
    expect(can("admin", "leads.assign")).toBe(true);
    expect(can("admin", "partners.manage")).toBe(true);
    expect(can("admin", "settings.write")).toBe(true);
    expect(can("admin", "users.manage")).toBe(false);
  });

  it("shows the activity log to admins, not to editors or partners (A22)", () => {
    expect(can("super_admin", "audit.read")).toBe(true);
    expect(can("admin", "audit.read")).toBe(true);
    // The log names leads, which content editors must not see.
    expect(can("content_editor", "audit.read")).toBe(false);
    expect(can("partner", "audit.read")).toBe(false);
  });

  it("shows money to admins only, never to editors, partners or students", () => {
    expect(can("super_admin", "payments.read")).toBe(true);
    expect(can("admin", "payments.read")).toBe(true);
    expect(can("content_editor", "payments.read")).toBe(false);
    expect(can("partner", "payments.read")).toBe(false);
    expect(can("student", "payments.read")).toBe(false);
    expect(can("admin", "payments.manage")).toBe(true);
    expect(can("content_editor", "payments.manage")).toBe(false);
    expect(can("partner", "payments.manage")).toBe(false);
  });

  it("keeps a content editor away from leads entirely (docs/03 §2)", () => {
    expect(can("content_editor", "content.write")).toBe(true);
    expect(can("content_editor", "leads.read")).toBe(false);
    expect(can("content_editor", "leads.write")).toBe(false);
    expect(can("content_editor", "leads.import")).toBe(false);
  });

  it("lets a partner work their leads but not assign or export them", () => {
    expect(can("partner", "leads.read")).toBe(true);
    expect(can("partner", "leads.write")).toBe(true);
    expect(can("partner", "leads.assign")).toBe(false);
    expect(can("partner", "leads.import")).toBe(false);
    expect(can("partner", "content.write")).toBe(false);
  });

  it("gives a student none of the back-office capabilities", () => {
    for (const capability of CAPABILITIES) {
      expect(can("student", capability)).toBe(false);
    }
  });

  it("answers for every role and capability, with no gaps", () => {
    for (const role of ROLES) {
      for (const capability of CAPABILITIES) {
        expect(typeof can(role as Role, capability)).toBe("boolean");
      }
    }
  });
});

describe("isStaff", () => {
  it("counts the three back-office roles", () => {
    expect(isStaff("super_admin")).toBe(true);
    expect(isStaff("admin")).toBe(true);
    expect(isStaff("content_editor")).toBe(true);
  });

  it("does not count partners or students", () => {
    expect(isStaff("partner")).toBe(false);
    expect(isStaff("student")).toBe(false);
  });
});

describe("homePathFor", () => {
  it.each([
    ["super_admin", "/admin"],
    ["admin", "/admin"],
    ["content_editor", "/admin"],
    ["partner", "/partner"],
    ["student", "/student"],
  ] as const)("sends %s to %s", (role, path) => {
    expect(homePathFor(role)).toBe(path);
  });
});
