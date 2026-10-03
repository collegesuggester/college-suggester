import { describe, expect, it } from "vitest";

import { adminDigestEmail, partnerDigestEmail } from "./digest-text";

const lead = (n: number, due?: string) => ({
  code: `LD-${String(n).padStart(6, "0")}`,
  name: `Student ${n}`,
  ...(due ? { due } : {}),
});

describe("partnerDigestEmail", () => {
  it("lists today's calls, the overdue ones and those never called", () => {
    const email = partnerDigestEmail(
      {
        partnerName: "Anil",
        dueToday: [lead(1)],
        overdue: [lead(2, "2026-10-01")],
        notCalled: [lead(3)],
        unseen: 2,
      },
      "https://x.test/partner",
    );
    expect(email?.subject).toBe(
      "Today: 1 to call today, 1 overdue, 1 not called yet",
    );
    expect(email?.text).toContain("Good morning Anil,");
    expect(email?.text).toContain(
      "Follow-ups due today:\n- LD-000001: Student 1",
    );
    expect(email?.text).toContain("- LD-000002: Student 2 (due 2026-10-01)");
    expect(email?.text).toContain("not called yet:\n- LD-000003: Student 3");
    expect(email?.text).toContain("2 students are marked NEW");
    expect(email?.text).toContain("https://x.test/partner");
  });

  it("sends nothing on a day with nothing to do", () => {
    expect(
      partnerDigestEmail(
        {
          partnerName: "Anil",
          dueToday: [],
          overdue: [],
          notCalled: [],
          unseen: 0,
        },
        "https://x.test",
      ),
    ).toBeNull();
  });

  it("keeps a long list short", () => {
    const email = partnerDigestEmail(
      {
        partnerName: "Anil",
        dueToday: Array.from({ length: 18 }, (_, i) => lead(i + 1)),
        overdue: [],
        notCalled: [],
        unseen: 0,
      },
      "https://x.test",
    );
    expect(email?.text).toContain("- and 3 more");
    expect(email?.text).not.toContain("LD-000016");
  });

  it("never carries a phone number", () => {
    const email = partnerDigestEmail(
      {
        partnerName: "Anil",
        dueToday: [lead(1)],
        overdue: [],
        notCalled: [],
        unseen: 0,
      },
      "https://x.test",
    );
    expect(email?.text).not.toMatch(/\d{10}/);
  });
});

describe("adminDigestEmail", () => {
  const quiet = {
    day: "2026-10-03",
    leadsYesterday: 12,
    paidYesterday: 2,
    collectedYesterday: "₹10,000",
    unassigned: 0,
    paidWithoutMentor: 0,
    overdueFollowUps: 0,
    notCalled: 0,
  };

  it("sums up yesterday", () => {
    const email = adminDigestEmail(quiet, "https://x.test/admin/dashboard");
    expect(email.subject).toBe(
      "College Suggester, 2026-10-03: 12 new leads, 2 paid",
    );
    expect(email.text).toContain("₹10,000 collected");
    expect(email.text).toContain("Nothing is waiting");
  });

  it("puts what needs doing first, paying students before all else", () => {
    const email = adminDigestEmail(
      { ...quiet, paidWithoutMentor: 1, unassigned: 4, overdueFollowUps: 7 },
      "https://x.test",
    );
    const text = email.text;
    expect(text).toContain("- 1 paid student has no mentor yet");
    expect(text.indexOf("no mentor")).toBeLessThan(
      text.indexOf("not assigned"),
    );
    expect(text).toContain("- 7 follow-ups overdue");
  });
});
