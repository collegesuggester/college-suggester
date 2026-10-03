import { describe, expect, it } from "vitest";

import en from "../../../messages/en.json";
import or from "../../../messages/or.json";

import {
  assignmentEmail,
  enquiryEmail,
  type EnquiryWords,
} from "./notice-text";

describe("assignmentEmail", () => {
  const student = {
    code: "LD-000012",
    name: "Priya Nayak",
    course: "B.Tech CSE",
    city: "Cuttack",
  };

  it("names one new student, and where to find their number", () => {
    const { subject, text } = assignmentEmail(
      "Anil",
      [student],
      "https://x.test/partner",
    );
    expect(subject).toBe("New student for you: Priya Nayak (LD-000012)");
    expect(text).toContain("Hello Anil,");
    expect(text).toContain("- LD-000012: Priya Nayak (B.Tech CSE, Cuttack)");
    expect(text).toContain("https://x.test/partner");
  });

  it("lists many, up to twenty, then counts the rest", () => {
    const many = Array.from({ length: 23 }, (_, i) => ({
      ...student,
      code: `LD-${String(i + 1).padStart(6, "0")}`,
      course: null,
      city: null,
    }));
    const { subject, text } = assignmentEmail("Anil", many, "https://x.test");
    expect(subject).toBe("23 new students for you");
    expect(text).toContain("- LD-000001: Priya Nayak\n");
    expect(text).toContain("- and 3 more");
    expect(text).not.toContain("LD-000021");
  });

  it("never carries a phone number", () => {
    const { text } = assignmentEmail("Anil", [student], "https://x.test");
    expect(text).not.toMatch(/\d{10}/);
  });
});

function wordsFrom(messages: typeof en): EnquiryWords {
  const m = messages.EnquiryEmail;
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
  return {
    subject: (v) => fill(m.subject, v),
    greeting: (v) => fill(m.greeting, v),
    received: (v) => fill(m.received, v),
    callBack: m.callBack,
    meanwhile: (v) => fill(m.meanwhile, v),
    track: (v) => fill(m.track, v),
    signOff: m.signOff,
  };
}

describe("enquiryEmail", () => {
  const input = {
    name: "Priya",
    code: "LD-000012",
    universitiesUrl: "https://x.test/universities",
    loginUrl: "https://x.test/login/student",
  };

  it("gives the reference, says a call is coming, and where to look meanwhile", () => {
    const { subject, text } = enquiryEmail(input, wordsFrom(en));
    expect(subject).toBe("We have your enquiry (LD-000012)");
    expect(text).toContain("Dear Priya,");
    expect(text).toContain("Your reference is LD-000012.");
    expect(text).toContain("https://x.test/universities");
    expect(text).toContain("https://x.test/login/student");
  });

  it("leaves out the sign-in line while student sign-in is off", () => {
    expect(
      enquiryEmail({ ...input, loginUrl: null }, wordsFrom(en)).text,
    ).not.toContain("Sign in");
  });

  it("is written in the student's language", () => {
    expect(enquiryEmail(input, wordsFrom(or)).text).toContain("ପ୍ରିୟ Priya,");
  });
});
