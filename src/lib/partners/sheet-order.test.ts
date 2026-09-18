import { describe, expect, it } from "vitest";

import { sortSheet } from "./sheet-order";

function row(
  name: string,
  overrides: Partial<{
    isNew: boolean;
    nextFollowUpAt: Date | null;
    assignedAt: Date | null;
  }> = {},
) {
  return {
    name,
    isNew: false,
    nextFollowUpAt: null,
    assignedAt: null,
    ...overrides,
  };
}

const names = (rows: { name: string }[]) => rows.map((r) => r.name);

describe("sortSheet", () => {
  it("puts leads the partner hasn't opened yet first (PRT-14)", () => {
    expect(
      names(
        sortSheet([
          row("Seen", { nextFollowUpAt: new Date("2026-09-19") }),
          row("Unopened", { isNew: true }),
        ]),
      ),
    ).toEqual(["Unopened", "Seen"]);
  });

  it("then whoever is due a call soonest", () => {
    expect(
      names(
        sortSheet([
          row("Next week", { nextFollowUpAt: new Date("2026-09-25") }),
          row("Tomorrow", { nextFollowUpAt: new Date("2026-09-19") }),
          row("No date"),
        ]),
      ),
    ).toEqual(["Tomorrow", "Next week", "No date"]);
  });

  it("keeps an overdue follow-up at the top, not buried", () => {
    expect(
      names(
        sortSheet([
          row("Due tomorrow", { nextFollowUpAt: new Date("2026-09-19") }),
          row("Overdue", { nextFollowUpAt: new Date("2026-09-01") }),
        ]),
      ),
    ).toEqual(["Overdue", "Due tomorrow"]);
  });

  it("then the most recently given, so fresh leads aren't lost at the bottom", () => {
    expect(
      names(
        sortSheet([
          row("Last week", { assignedAt: new Date("2026-09-10") }),
          row("Today", { assignedAt: new Date("2026-09-18") }),
        ]),
      ),
    ).toEqual(["Today", "Last week"]);
  });

  it("breaks any remaining tie by name, so the sheet doesn't reshuffle", () => {
    expect(names(sortSheet([row("Zoya"), row("Arjun")]))).toEqual([
      "Arjun",
      "Zoya",
    ]);
  });

  it("leaves the original list alone", () => {
    const list = [row("Zoya"), row("Arjun")];
    sortSheet(list);
    expect(names(list)).toEqual(["Zoya", "Arjun"]);
  });
});
