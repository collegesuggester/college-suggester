import { describe, expect, it } from "vitest";

import { parseManualLead } from "./manual-lead-schema";

const minimal = {
  name: "Asha Rao",
  phone: "98765 43210",
  sourceChannel: "walk_in",
  consent: "on",
};

function valuesFor(overrides: Record<string, unknown> = {}) {
  const result = parseManualLead({ ...minimal, ...overrides });
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.values;
}

function errorsFor(overrides: Record<string, unknown>) {
  const result = parseManualLead({ ...minimal, ...overrides });
  if (result.ok) throw new Error("expected errors");
  return result.errors as Record<string, string>;
}

describe("parseManualLead", () => {
  it("needs only a name, a mobile number, a source and the consent tick", () => {
    const values = valuesFor();
    expect(values.name).toBe("Asha Rao");
    expect(values.phone).toBe("919876543210");
    expect(values.sourceChannel).toBe("walk_in");
    expect(values.partnerId).toBeNull();
    expect(values.percentage).toBeNull();
  });

  it("refuses a number that isn't an Indian mobile", () => {
    expect(errorsFor({ phone: "12345" }).phone).toMatch(/10-digit/);
    expect(errorsFor({ phone: "" }).phone).toMatch(/10-digit/);
  });

  it("checks a WhatsApp number when one is given, and only then", () => {
    expect(valuesFor({ whatsappPhone: "" }).whatsappPhone).toBeNull();
    expect(valuesFor({ whatsappPhone: "9123456789" }).whatsappPhone).toBe(
      "919123456789",
    );
    expect(errorsFor({ whatsappPhone: "123" }).whatsappPhone).toMatch(
      /10-digit/,
    );
  });

  it("won't add a student who hasn't agreed to be contacted", () => {
    expect(errorsFor({ consent: "" }).consent).toMatch(
      /agreed to be contacted/,
    );
  });

  it("needs a known source", () => {
    expect(errorsFor({ sourceChannel: "" }).sourceChannel).toMatch(/came from/);
    expect(errorsFor({ sourceChannel: "partner" }).sourceChannel).toMatch(
      /came from/,
    );
  });

  it("checks the percentage, the budget and the partner", () => {
    expect(errorsFor({ percentage: "101" }).percentage).toMatch(/above 100/);
    expect(errorsFor({ percentage: "abc" }).percentage).toMatch(/number/);
    expect(valuesFor({ percentage: "72.5" }).percentage).toBe(72.5);
    expect(errorsFor({ budget: "cheap" }).budget).toMatch(/list/);
    expect(errorsFor({ partnerId: "nope" }).partnerId).toMatch(/partner/);
  });
});
