import { describe, expect, it } from "vitest";

import {
  ACTION_AREAS,
  ACTION_SHAPE,
  actionVerb,
  ENTITY_TYPES,
  isEntityType,
} from "./areas";

describe("the activity log's names", () => {
  it("every area makes a valid action name", () => {
    for (const area of ACTION_AREAS) {
      expect(`${area}.update`).toMatch(ACTION_SHAPE);
    }
  });

  it("rejects action names the database would refuse", () => {
    for (const bad of ["university", "University.update", "a.b.c", "a-b.c"]) {
      expect(bad).not.toMatch(ACTION_SHAPE);
    }
  });

  it("knows each kind of record and nothing else", () => {
    expect(isEntityType("university")).toBe(true);
    expect(isEntityType("toString")).toBe(false);
    expect(isEntityType("made_up")).toBe(false);
    expect(Object.keys(ENTITY_TYPES).length).toBeGreaterThan(10);
  });

  it("reads the verb out of an action", () => {
    expect(actionVerb("lead.delete_spam")).toBe("delete spam");
    expect(actionVerb("auth.sign_in")).toBe("sign in");
  });
});
