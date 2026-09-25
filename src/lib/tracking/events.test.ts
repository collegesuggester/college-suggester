import { describe, expect, it } from "vitest";

import { adsSendTo, eventForHref, pixelCall } from "./events";

describe("eventForHref", () => {
  it("knows a call link and the WhatsApp links", () => {
    expect(eventForHref("tel:+919876543210")).toBe("call_click");
    expect(eventForHref("https://wa.me/919876543210?text=Hi")).toBe(
      "whatsapp_click",
    );
    expect(eventForHref("https://api.whatsapp.com/send?phone=91")).toBe(
      "whatsapp_click",
    );
  });

  it("ignores every other link", () => {
    expect(eventForHref("/universities")).toBeNull();
    expect(eventForHref("https://example.com/wa.me/")).toBeNull();
    expect(eventForHref("mailto:a@b.in")).toBeNull();
    expect(eventForHref(null)).toBeNull();
  });
});

describe("pixelCall", () => {
  it("uses Meta's standard Lead event for a lead", () => {
    expect(pixelCall("lead_submit")).toEqual({ kind: "track", name: "Lead" });
    expect(pixelCall("call_click").kind).toBe("trackCustom");
  });
});

describe("adsSendTo", () => {
  it("needs both the ID and the label", () => {
    expect(adsSendTo("AW-123456", "abcdef")).toBe("AW-123456/abcdef");
    expect(adsSendTo("AW-123456", null)).toBeNull();
    expect(adsSendTo(null, "abcdef")).toBeNull();
  });
});
