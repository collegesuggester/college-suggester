import { describe, expect, it } from "vitest";

import {
  creditDecision,
  paymentLinkPath,
  readPartnerRef,
} from "./partner-link";

describe("readPartnerRef", () => {
  it.each([
    ["PT-007", "PT-007"],
    ["pt-7", "PT-007"],
    ["PT7", "PT-007"],
    [" PT-1234 ", "PT-1234"],
  ])("reads %s", (input, code) => {
    expect(readPartnerRef(input)).toBe(code);
  });

  it.each(["LD-007", "PT-", "PT-12ab", "<script>", "", 7, null])(
    "ignores %s",
    (input) => {
      expect(readPartnerRef(input)).toBeNull();
    },
  );
});

describe("paymentLinkPath", () => {
  it("points at the plan's checkout with the partner's code", () => {
    expect(paymentLinkPath("standard", "PT-007")).toBe(
      "/checkout/standard?ref=PT-007",
    );
  });
});

describe("creditDecision", () => {
  it("credits the partner whose own student used the link", () => {
    expect(
      creditDecision({ linkPartnerId: "p1", assignedPartnerId: "p1" }),
    ).toEqual({ creditedPartnerId: "p1", assignToLinkPartner: false });
  });

  it("gives a student with no partner to the partner who sent the link", () => {
    expect(
      creditDecision({ linkPartnerId: "p1", assignedPartnerId: null }),
    ).toEqual({ creditedPartnerId: "p1", assignToLinkPartner: true });
  });

  it("never takes another partner's student, nor credits the sale", () => {
    expect(
      creditDecision({ linkPartnerId: "p1", assignedPartnerId: "p2" }),
    ).toEqual({ creditedPartnerId: null, assignToLinkPartner: false });
  });

  it("credits nobody without a link", () => {
    expect(
      creditDecision({ linkPartnerId: null, assignedPartnerId: "p2" }),
    ).toEqual({ creditedPartnerId: null, assignToLinkPartner: false });
  });
});
