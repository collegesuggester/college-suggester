import { describe, expect, it } from "vitest";

import {
  formatPhone,
  maskPhone,
  normaliseIndianMobile,
  normalisePhone,
  telHref,
  whatsAppHref,
} from "./contact";

describe("normalisePhone", () => {
  it.each([
    ["9876543210", "919876543210"],
    ["+91 98765 43210", "919876543210"],
    ["+91-98765-43210", "919876543210"],
    ["091 98765 43210", "919876543210"],
    ["0 9876543210", "919876543210"],
    ["  919876543210  ", "919876543210"],
  ])("reads %s as %s", (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "   ",
    "not a number",
    "12345",
    "9".repeat(16),
  ])("returns null for %s", (input) => {
    expect(normalisePhone(input)).toBeNull();
  });
});

describe("telHref", () => {
  it("builds a dialable link", () => {
    expect(telHref("98765 43210")).toBe("tel:+919876543210");
  });

  it("returns null when there is no usable number, so the button can be hidden", () => {
    expect(telHref(null)).toBeNull();
  });
});

describe("whatsAppHref", () => {
  it("builds a click-to-chat link", () => {
    expect(whatsAppHref("9876543210")).toBe("https://wa.me/919876543210");
  });

  it("pre-fills and encodes the first message", () => {
    expect(whatsAppHref("9876543210", "Hi! I need admission help")).toBe(
      "https://wa.me/919876543210?text=Hi!%20I%20need%20admission%20help",
    );
  });

  it("ignores a blank message", () => {
    expect(whatsAppHref("9876543210", "   ")).toBe(
      "https://wa.me/919876543210",
    );
  });

  it("returns null for an unusable number", () => {
    expect(whatsAppHref("12345")).toBeNull();
  });
});

describe("formatPhone", () => {
  it("groups an Indian mobile as +91 XXXXX XXXXX", () => {
    expect(formatPhone("09876543210")).toBe("+91 98765 43210");
  });

  it("keeps other country numbers in one group", () => {
    expect(formatPhone("+1 202 555 0143")).toBe("+12025550143");
  });

  it("returns null when there is nothing to show", () => {
    expect(formatPhone("")).toBeNull();
  });
});

describe("normaliseIndianMobile", () => {
  it.each([
    ["9876543210", "919876543210"],
    ["+91 98765 43210", "919876543210"],
    ["098765-43210", "919876543210"],
    ["6123456789", "916123456789"],
  ])("accepts %s", (input, expected) => {
    expect(normaliseIndianMobile(input)).toBe(expected);
  });

  it.each([
    ["5876543210", "starts with 5"],
    ["987654321", "only nine digits"],
    ["98765432101", "eleven digits"],
    ["+1 202 555 0143", "not an Indian number"],
    ["", "empty"],
  ])("rejects %s (%s)", (input) => {
    expect(normaliseIndianMobile(input)).toBeNull();
  });
});

describe("maskPhone", () => {
  it("keeps the first two and last three digits of an Indian mobile", () => {
    expect(maskPhone("919876543210")).toBe("+91 98••• ••210");
    expect(maskPhone("9876543210")).toBe("+91 98••• ••210");
  });

  it("never shows the full number", () => {
    const masked = maskPhone("919876543210") ?? "";
    expect(masked.replace(/\D/g, "")).not.toContain("9876543210");
  });

  it("masks an overseas number too", () => {
    expect(maskPhone("+1 202 555 0143")).toBe("+12••••••143");
  });

  it("returns null when there is nothing to show", () => {
    expect(maskPhone(null)).toBeNull();
    expect(maskPhone("12345")).toBeNull();
  });
});
