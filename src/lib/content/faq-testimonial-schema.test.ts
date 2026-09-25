import { describe, expect, it } from "vitest";

import {
  parseFaq,
  parseTestimonial,
  testimonialShowBlocker,
} from "./faq-testimonial-schema";

describe("parseFaq", () => {
  it("takes a question and an answer", () => {
    expect(
      parseFaq({
        question: " Is counselling free? ",
        answer: "Yes, the first call.",
      }),
    ).toEqual({
      ok: true,
      values: {
        question: "Is counselling free?",
        answer: "Yes, the first call.",
      },
    });
  });

  it("needs both, within their limits", () => {
    const result = parseFaq({ question: "", answer: "x".repeat(2001) });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.question).toMatch(/Enter the question/);
      expect(result.errors.answer).toMatch(/2,000/);
    }
  });
});

describe("parseTestimonial", () => {
  const good = {
    studentName: "Asha Rao",
    course: "",
    quote: "The counsellor explained every option clearly.",
    rating: "",
    consentOnFile: "on",
  };

  it("reads a testimonial, treating blanks as none", () => {
    const result = parseTestimonial(good);
    expect(result).toEqual({
      ok: true,
      values: {
        studentName: "Asha Rao",
        course: null,
        quote: "The counsellor explained every option clearly.",
        rating: null,
        consentOnFile: true,
      },
    });
  });

  it("reads a rating from 1 to 5 and refuses others", () => {
    expect(parseTestimonial({ ...good, rating: "4" })).toMatchObject({
      ok: true,
      values: { rating: 4 },
    });
    for (const rating of ["0", "6", "4.5", "abc"]) {
      expect(parseTestimonial({ ...good, rating }).ok).toBe(false);
    }
  });

  it("needs a name and a real quote", () => {
    const result = parseTestimonial({ ...good, studentName: "", quote: "ok" });
    expect(result.ok).toBe(false);
  });

  it("treats an unticked consent box as no consent", () => {
    expect(
      parseTestimonial({ ...good, consentOnFile: undefined }),
    ).toMatchObject({
      ok: true,
      values: { consentOnFile: false },
    });
  });
});

describe("testimonialShowBlocker", () => {
  it("refuses to show a testimonial without consent", () => {
    expect(testimonialShowBlocker(false)).toMatch(/consent/);
    expect(testimonialShowBlocker(true)).toBeNull();
  });
});
