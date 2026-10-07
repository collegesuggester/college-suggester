import { describe, expect, it } from "vitest";

import {
  EMPTY_PAYMENT_FILTERS,
  orderCodeQuery,
  PAYMENT_EXPORT_HEADINGS,
  paymentExportFileName,
  paymentExportRow,
  paymentsHref,
  paymentsWindow,
  parsePaymentFilters,
} from "./admin-filters";

describe("parsePaymentFilters", () => {
  it("reads a bookmarked view", () => {
    expect(
      parsePaymentFilters({
        q: " Priya ",
        status: "paid",
        from: "2026-09-01",
        to: "2026-09-30",
        page: "3",
      }),
    ).toEqual({
      q: "Priya",
      status: "paid",
      from: "2026-09-01",
      to: "2026-09-30",
      page: 3,
    });
  });

  it("ignores anything it doesn't recognise instead of failing", () => {
    expect(
      parsePaymentFilters({
        status: "stolen",
        from: "2026-02-30",
        to: "yesterday",
        page: "-4",
      }),
    ).toEqual(EMPTY_PAYMENT_FILTERS);
  });

  it("keeps a pasted search short", () => {
    expect(parsePaymentFilters({ q: "x".repeat(500) }).q).toHaveLength(100);
  });
});

describe("paymentsHref", () => {
  it("writes the view back into the address", () => {
    expect(
      paymentsHref(EMPTY_PAYMENT_FILTERS, { status: "paid", q: "ORD-2026-1" }),
    ).toBe("/admin/payments?q=ORD-2026-1&status=paid");
  });

  it("starts a changed filter at page 1, but keeps the page when paging", () => {
    const onPage3 = {
      ...EMPTY_PAYMENT_FILTERS,
      status: "paid" as const,
      page: 3,
    };
    expect(paymentsHref(onPage3, { status: "failed" })).toBe(
      "/admin/payments?status=failed",
    );
    expect(paymentsHref(onPage3, { page: 4 })).toBe(
      "/admin/payments?status=paid&page=4",
    );
  });

  it("exports the whole filtered list, not one page", () => {
    expect(
      paymentsHref(
        { ...EMPTY_PAYMENT_FILTERS, status: "paid", page: 2 },
        {},
        "/admin/payments/export",
      ),
    ).toBe("/admin/payments/export?status=paid");
  });
});

describe("orderCodeQuery", () => {
  it("recognises an order code however it was typed", () => {
    expect(orderCodeQuery("ord-2026-45")).toBe("ORD-2026-000045");
  });

  it("leaves names and numbers to the leads search", () => {
    expect(orderCodeQuery("Priya")).toBeNull();
    expect(orderCodeQuery("9876543210")).toBeNull();
  });
});

describe("paymentsWindow", () => {
  it("reads the days as India time", () => {
    expect(paymentsWindow({ from: "2026-10-01", to: "2026-10-01" })).toEqual({
      gte: new Date("2026-09-30T18:30:00Z"),
      lt: new Date("2026-10-01T18:30:00Z"),
    });
  });
});

describe("the Excel export", () => {
  const order = {
    code: "ORD-2026-000045",
    createdAt: new Date("2026-10-01T04:30:00Z"),
    paidAt: new Date("2026-10-01T04:35:00Z"),
    status: "paid",
    planName: "Standard",
    amountPaise: 500_000,
    refundedPaise: 0,
    gateway: "razorpay",
    method: "netbanking",
    gatewayPaymentId: "pay_ABC",
    leadCode: "LD-000012",
    studentName: "=HYPERLINK(evil)",
    phone: "919876543210",
    email: null,
    partnerCode: "PT-001",
    partnerName: "Test Partner",
    creditedPartnerCode: "PT-001",
  };

  it("has a heading for every value", () => {
    expect(paymentExportRow(order)).toHaveLength(
      PAYMENT_EXPORT_HEADINGS.length,
    );
  });

  it("shows rupees, Indian time and readable words", () => {
    const row = paymentExportRow(order);
    expect(row[1]).toBe("2026-10-01 10:00");
    expect(row[3]).toBe("Paid");
    expect(row[5]).toBe(5000);
    expect(row[6]).toBe("");
    expect(row[7]).toBe("Razorpay");
    expect(row[8]).toBe("Netbanking");
    expect(row[12]).toBe("+91 98765 43210");
  });

  it("shows what was refunded", () => {
    const row = paymentExportRow({
      ...order,
      status: "partially_refunded",
      refundedPaise: 200_000,
    });
    expect(row[3]).toBe("Partly refunded");
    expect(row[6]).toBe(2000);
  });

  it("never lets a student's text run as a formula", () => {
    expect(paymentExportRow(order)[11]).toBe("'=HYPERLINK(evil)");
  });

  it("names the file by the day", () => {
    expect(paymentExportFileName(new Date("2026-10-02T20:00:00Z"))).toBe(
      "payments-2026-10-03.xlsx",
    );
  });
});
