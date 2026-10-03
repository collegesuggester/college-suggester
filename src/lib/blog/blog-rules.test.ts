import { describe, expect, it } from "vitest";

import {
  MAX_RELATED_UNIVERSITIES,
  parsePost,
  publishProblem,
  readingMinutes,
  summaryOf,
  wordCount,
} from "./blog-rules";

const UNI = "0192f4c1-1111-7aaa-8bbb-123456789abc";

function form(overrides: Partial<Parameters<typeof parsePost>[0]> = {}) {
  return {
    title: "How to choose a B.Tech college in Odisha",
    slug: "",
    categoryId: "",
    excerpt: "",
    body: "<p>Text</p>",
    authorName: "College Suggester team",
    seoTitle: "",
    seoDescription: "",
    universityIds: [],
    ...overrides,
  };
}

describe("parsePost", () => {
  it("makes the address from the title when none is typed", () => {
    const parsed = parsePost(form());
    expect(parsed.ok && parsed.values).toMatchObject({
      slug: "how-to-choose-a-b-tech-college-in-odisha",
      categoryId: null,
      excerpt: null,
      seoTitle: null,
    });
  });

  it("tidies a typed address", () => {
    const parsed = parsePost(form({ slug: "  KIIT Fees 2026! " }));
    expect(parsed.ok && parsed.values.slug).toBe("kiit-fees-2026");
  });

  it("refuses addresses the blog uses itself", () => {
    expect(parsePost(form({ slug: "category" }))).toEqual({
      ok: false,
      errors: { slug: expect.stringContaining("used by the blog itself") },
    });
  });

  it("keeps each related university once, and at most six", () => {
    const parsed = parsePost(form({ universityIds: [UNI, UNI, ""] }));
    expect(parsed.ok && parsed.values.universityIds).toEqual([UNI]);

    const many = Array.from(
      { length: MAX_RELATED_UNIVERSITIES + 1 },
      (_, i) => `0192f4c1-1111-7aaa-8bbb-12345678900${i}`,
    );
    expect(parsePost(form({ universityIds: many })).ok).toBe(false);
  });

  it("says what's wrong, field by field", () => {
    const parsed = parsePost(
      form({ title: "Hi", authorName: "", categoryId: "not-an-id" }),
    );
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(Object.keys(parsed.errors).sort()).toEqual([
        "authorName",
        "categoryId",
        "title",
      ]);
    }
  });
});

describe("publishing", () => {
  const words = (n: number) => `<p>${Array(n).fill("word").join(" ")}</p>`;

  it("needs a title and at least 150 words", () => {
    expect(publishProblem({ title: null, body: words(300) })).toMatch(/title/);
    expect(publishProblem({ title: "T", body: words(149) })).toMatch(
      /at least 150 words.*has 149/,
    );
    expect(publishProblem({ title: "T", body: words(150) })).toBeNull();
  });

  it("counts words in the text, not the HTML", () => {
    expect(
      wordCount("<h2>Fees</h2><p>Two&nbsp;words <strong>more</strong></p>"),
    ).toBe(4);
    expect(wordCount("")).toBe(0);
  });

  it("estimates reading time at 200 words a minute, at least one", () => {
    expect(readingMinutes(words(50))).toBe(1);
    expect(readingMinutes(words(1000))).toBe(5);
  });
});

describe("summaryOf", () => {
  it("uses the admin's summary, or the first words, cut at a word", () => {
    expect(summaryOf("Written summary", "<p>Body</p>")).toBe("Written summary");
    expect(summaryOf(null, "<p>Short body.</p>")).toBe("Short body.");
    const long = summaryOf(null, `<p>${"admission ".repeat(40)}</p>`, 50);
    expect(long.endsWith("…")).toBe(true);
    expect(long.length).toBeLessThanOrEqual(51);
    expect(long).not.toMatch(/admissio…$/);
  });
});
