import { describe, expect, it } from "vitest";

import { LEAD_STATUSES } from "@/lib/leads/lead-status";

import {
  leadStatusAfterPayment,
  normaliseOrderCode,
  paiseToRupees,
  planSnapshot,
  readPlanSnapshot,
} from "./rules";

const STANDARD = {
  slug: "standard",
  tier: "standard",
  name: "Standard",
  features: ["Document guidance", "Regular follow-up"],
  pricePaise: 500_000,
  includesDedicatedMentor: false,
};

describe("planSnapshot", () => {
  it("freezes the plan as the student saw it", () => {
    const snapshot = planSnapshot(STANDARD, "hi");
    expect(snapshot).toEqual({ ...STANDARD, locale: "hi" });

    // A later edit to the plan's features doesn't reach the snapshot.
    STANDARD.features.push("Added later");
    expect(snapshot.features).toHaveLength(2);
    STANDARD.features.pop();
  });

  it("reads back what it stored", () => {
    const stored = JSON.parse(JSON.stringify(planSnapshot(STANDARD, "en")));
    expect(readPlanSnapshot(stored)).toEqual({ ...STANDARD, locale: "en" });
  });

  it("refuses a damaged snapshot instead of showing nonsense", () => {
    expect(readPlanSnapshot(null)).toBeNull();
    expect(readPlanSnapshot({ name: "Standard" })).toBeNull();
    expect(readPlanSnapshot({ ...STANDARD, pricePaise: "5000" })).toBeNull();
  });
});

describe("leadStatusAfterPayment", () => {
  it.each(
    LEAD_STATUSES.filter(
      (s) => s !== "admission_processing" && s !== "admission_completed",
    ),
  )("moves a %s lead to Paid", (status) => {
    expect(leadStatusAfterPayment(status)).toBe("subscription_purchased");
  });

  it.each(["admission_processing", "admission_completed"] as const)(
    "never sends a %s lead backwards",
    (status) => {
      expect(leadStatusAfterPayment(status)).toBe(status);
    },
  );
});

describe("paiseToRupees", () => {
  it("turns the gateway's paise into rupees", () => {
    expect(paiseToRupees(100_000)).toBe(1000);
    expect(paiseToRupees(1_500_000)).toBe(15_000);
  });
});

describe("normaliseOrderCode", () => {
  it.each([
    ["ORD-2026-000045", "ORD-2026-000045"],
    ["ord-2026-45", "ORD-2026-000045"],
    [" ORD-2027-1 ", "ORD-2027-000001"],
  ])("reads %s", (input, code) => {
    expect(normaliseOrderCode(input)).toBe(code);
  });

  it.each(["LD-000045", "ORD-26-45", "ORD-2026-", "ORD-2026-45; drop", ""])(
    "refuses %s",
    (input) => {
      expect(normaliseOrderCode(input)).toBeNull();
    },
  );
});
