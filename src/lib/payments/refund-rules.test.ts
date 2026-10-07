import { describe, expect, it } from "vitest";

import {
  isRefundable,
  paiseToInput,
  parseRefund,
  refundablePaise,
  refundLine,
  refundRoute,
  rupeesToPaise,
  statusAfterRefunds,
} from "./refund-rules";

const ONLINE = { amountPaise: 499_900, refundedPaise: 0, gateway: "razorpay" };
const OFFLINE = { amountPaise: 300_000, refundedPaise: 0, gateway: "offline" };

describe("rupeesToPaise", () => {
  it("reads amounts the way an admin types them", () => {
    expect(rupeesToPaise("4999")).toBe(499_900);
    expect(rupeesToPaise("4,999")).toBe(499_900);
    expect(rupeesToPaise("₹ 4999.5")).toBe(499_950);
    expect(rupeesToPaise("0.01")).toBe(1);
  });

  it("refuses nothing, zero, negatives and three decimals", () => {
    for (const value of ["", "0", "-5", "12.345", "abc", null, undefined]) {
      expect(rupeesToPaise(value)).toBeNull();
    }
  });
});

describe("what can be refunded", () => {
  it("only a paid order, or one partly refunded already", () => {
    expect(isRefundable("paid")).toBe(true);
    expect(isRefundable("partially_refunded")).toBe(true);
    for (const status of ["created", "failed", "cancelled", "refunded"]) {
      expect(isRefundable(status)).toBe(false);
    }
  });

  it("never more than is left", () => {
    expect(refundablePaise({ amountPaise: 1000, refundedPaise: 400 })).toBe(
      600,
    );
    expect(refundablePaise({ amountPaise: 1000, refundedPaise: 1000 })).toBe(0);
  });

  it("names the order by what is left", () => {
    expect(statusAfterRefunds({ amountPaise: 1000, refundedPaise: 0 })).toBe(
      "paid",
    );
    expect(statusAfterRefunds({ amountPaise: 1000, refundedPaise: 1 })).toBe(
      "partially_refunded",
    );
    expect(statusAfterRefunds({ amountPaise: 1000, refundedPaise: 1000 })).toBe(
      "refunded",
    );
  });

  it("sends online money back the way it came, offline money by hand", () => {
    expect(refundRoute("razorpay")).toBe("gateway");
    expect(refundRoute("practice")).toBe("gateway");
    expect(refundRoute("offline")).toBe("offline");
  });
});

describe("parseRefund", () => {
  it("takes an online refund with a reason", () => {
    expect(
      parseRefund({ amount: "4999", reason: "Changed their mind" }, ONLINE),
    ).toEqual({
      ok: true,
      values: {
        amountPaise: 499_900,
        reason: "Changed their mind",
        method: null,
        reference: null,
      },
    });
  });

  it("refuses more than was paid, counting earlier refunds", () => {
    expect(parseRefund({ amount: "5000", reason: "Too much" }, ONLINE)).toEqual(
      { ok: false, error: "tooMuch" },
    );
    expect(
      parseRefund(
        { amount: "2000", reason: "Second part" },
        { ...ONLINE, refundedPaise: 300_000 },
      ),
    ).toEqual({ ok: false, error: "tooMuch" });
  });

  it("needs a reason", () => {
    expect(parseRefund({ amount: "100", reason: " " }, ONLINE)).toEqual({
      ok: false,
      error: "reason",
    });
    expect(
      parseRefund({ amount: "100", reason: "x".repeat(301) }, ONLINE),
    ).toEqual({ ok: false, error: "reason" });
  });

  it("asks how an offline payment was returned", () => {
    expect(parseRefund({ amount: "100", reason: "Partly" }, OFFLINE)).toEqual({
      ok: false,
      error: "method",
    });
    expect(
      parseRefund(
        {
          amount: "3000",
          reason: "Plan not started",
          method: "bank_transfer",
          reference: " UTR123 ",
        },
        OFFLINE,
      ),
    ).toEqual({
      ok: true,
      values: {
        amountPaise: 300_000,
        reason: "Plan not started",
        method: "bank_transfer",
        reference: "UTR123",
      },
    });
  });
});

describe("how refunds read in the admin panel", () => {
  const day = (date: Date) => date.toISOString().slice(0, 10);
  const refund = {
    amountPaise: 200_000,
    status: "processed" as const,
    method: "razorpay",
    reason: "Admission cancelled",
    failedReason: null,
    createdAt: new Date("2026-10-07T06:00:00Z"),
  };

  it("fills the amount box with what is left", () => {
    expect(paiseToInput(499_900)).toBe("4999");
    expect(paiseToInput(499_950)).toBe("4999.50");
  });

  it("says how much, how, when and why", () => {
    expect(refundLine(refund, day)).toBe(
      "₹2,000 refunded through Razorpay, 2026-10-07: Admission cancelled",
    );
    expect(
      refundLine({ ...refund, status: "pending", method: "cash" }, day),
    ).toBe("₹2,000 refund on its way in cash, 2026-10-07: Admission cancelled");
    expect(
      refundLine(
        { ...refund, status: "failed", failedReason: "Payment too old" },
        day,
      ),
    ).toBe("Refund of ₹2,000 failed (2026-10-07): Payment too old");
  });
});
