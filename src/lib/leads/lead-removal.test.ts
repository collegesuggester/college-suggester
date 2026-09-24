import { describe, expect, it } from "vitest";

import {
  leadRemovalOptions,
  partnerDeleteBlocker,
  spamDeleteBlocker,
} from "./lead-removal";

const fresh = { archived: false, anonymised: false, everAssigned: false };

describe("leadRemovalOptions", () => {
  it("offers everything on a lead nobody has held", () => {
    expect(leadRemovalOptions(fresh)).toEqual({
      archive: true,
      restore: false,
      erase: true,
      deleteAsSpam: true,
    });
  });

  it("offers restore only for an archived lead that still has its details", () => {
    expect(leadRemovalOptions({ ...fresh, archived: true }).restore).toBe(true);
    expect(
      leadRemovalOptions({
        archived: true,
        anonymised: true,
        everAssigned: false,
      }).restore,
    ).toBe(false);
  });

  it("never lets a lead a partner has held be deleted", () => {
    const held = { ...fresh, everAssigned: true };
    expect(leadRemovalOptions(held).deleteAsSpam).toBe(false);
    expect(spamDeleteBlocker(held)).toMatch(/partner has held/);
    expect(spamDeleteBlocker(fresh)).toBeNull();
  });

  it("offers no second erase", () => {
    expect(
      leadRemovalOptions({ ...fresh, anonymised: true, archived: true }).erase,
    ).toBe(false);
  });
});

describe("partnerDeleteBlocker", () => {
  const unused = {
    assignedLeads: 0,
    addedLeads: 0,
    assignmentHistory: 0,
    contactTaps: 0,
    everSignedIn: false,
  };

  it("allows an account that never did anything", () => {
    expect(partnerDeleteBlocker(unused)).toBeNull();
  });

  it("says to move leads first, then to suspend once there is any record", () => {
    expect(partnerDeleteBlocker({ ...unused, assignedLeads: 3 })).toMatch(
      /Move them/,
    );
    for (const used of [
      { addedLeads: 1 },
      { assignmentHistory: 2 },
      { contactTaps: 5 },
      { everSignedIn: true },
    ]) {
      expect(partnerDeleteBlocker({ ...unused, ...used })).toMatch(/Suspend/);
    }
  });
});
