import { describe, expect, it } from "vitest";

import { isSubscriptionStatus, parseOfflinePayment } from "./offline";

const NOW = new Date("2026-10-03T10:00:00+05:30");

function form(overrides: Record<string, unknown> = {}) {
  return {
    planSlug: "standard",
    amount: "5,000",
    method: "cash",
    reference: "  Receipt 117 ",
    paidOn: "2026-10-01",
    creditPartner: "on",
    ...overrides,
  };
}

describe("parseOfflinePayment", () => {
  it("reads the amount in rupees, the method and the day it was paid", () => {
    const parsed = parseOfflinePayment(form(), NOW);
    expect(parsed).toEqual({
      ok: true,
      values: {
        planSlug: "standard",
        amountPaise: 500_000,
        method: "cash",
        reference: "Receipt 117",
        paidAt: new Date("2026-10-01T12:00:00+05:30"),
        creditPartner: true,
      },
    });
  });

  it("takes today, an empty reference, and no partner credit", () => {
    const parsed = parseOfflinePayment(
      form({ paidOn: "2026-10-03", reference: "", creditPartner: undefined }),
      NOW,
    );
    expect(parsed.ok && parsed.values).toMatchObject({
      reference: null,
      creditPartner: false,
    });
  });

  it.each([
    [{ amount: "0" }, "amount"],
    [{ amount: "4999.50" }, "amount"],
    [{ amount: "abc" }, "amount"],
    [{ amount: "600000" }, "amount"],
    [{ method: "bitcoin" }, "method"],
    [{ planSlug: "../x" }, "plan"],
    [{ paidOn: "2026-10-04" }, "paidOn"], // tomorrow
    [{ paidOn: "2025-09-01" }, "paidOn"], // over a year ago
    [{ paidOn: "2026-02-30" }, "paidOn"], // no such day
    [{ reference: "x".repeat(101) }, "reference"],
  ])("refuses %o", (overrides, error) => {
    expect(parseOfflinePayment(form(overrides), NOW)).toEqual({
      ok: false,
      error,
    });
  });
});

describe("isSubscriptionStatus", () => {
  it("knows the three statuses", () => {
    expect(isSubscriptionStatus("completed")).toBe(true);
    expect(isSubscriptionStatus("refunded")).toBe(false);
  });
});
