import { describe, expect, it } from "vitest";

import { changeRows, displayValue, fieldLabel } from "./display";

describe("fieldLabel", () => {
  it("reads a field name as words", () => {
    expect(fieldLabel("totalFeeMax")).toBe("Total fee max");
    expect(fieldLabel("nirf_rank")).toBe("Nirf rank");
    expect(fieldLabel("status")).toBe("Status");
  });
});

describe("displayValue", () => {
  it("shows empty as a dash and lists with commas", () => {
    expect(displayValue(null)).toBe("—");
    expect(displayValue([])).toBe("—");
    expect(displayValue(["UGC", "AICTE"])).toBe("UGC, AICTE");
    expect(displayValue(true)).toBe("Yes");
    expect(displayValue(1400000)).toBe("1400000");
  });
});

describe("changeRows", () => {
  it("shows each edit as before and after", () => {
    expect(changeRows({ totalFee: { from: 1200000, to: 1400000 } })).toEqual([
      { kind: "change", field: "Total fee", from: "1200000", to: "1400000" },
    ]);
  });

  it("shows other facts as they are", () => {
    expect(changeRows({ leads: ["LD-000001", "LD-000002"] })).toEqual([
      { kind: "fact", field: "Leads", value: "LD-000001, LD-000002" },
    ]);
  });

  it("has nothing to show for an entry without changes", () => {
    expect(changeRows(null)).toEqual([]);
    expect(changeRows("text")).toEqual([]);
  });
});
