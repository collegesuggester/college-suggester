import { describe, expect, it } from "vitest";

import { sanitisePageBody } from "./sanitise-html";

describe("sanitisePageBody", () => {
  it("keeps the formatting a page actually needs", () => {
    const html =
      "<h2>Refunds</h2><p>Ask within <strong>7 days</strong>.</p><ul><li>One</li></ul>";
    expect(sanitisePageBody(html)).toBe(html);
  });

  it("removes a script, however it is smuggled in", () => {
    expect(sanitisePageBody("<p>Hi</p><script>alert(1)</script>")).toBe(
      "<p>Hi</p>",
    );
    expect(sanitisePageBody('<img src=x onerror="alert(1)">')).toBe("");
  });

  it("removes event handlers from tags it keeps", () => {
    expect(sanitisePageBody('<p onclick="alert(1)">Hi</p>')).toBe("<p>Hi</p>");
  });

  it("refuses a javascript: link", () => {
    expect(
      sanitisePageBody('<a href="javascript:alert(1)">Tap</a>'),
    ).not.toContain("javascript:");
  });

  it("keeps ordinary links, and makes outside ones safe to open", () => {
    const result = sanitisePageBody('<a href="https://example.in">Site</a>');
    expect(result).toContain('href="https://example.in"');
    expect(result).toContain('rel="noopener noreferrer"');
  });

  it("keeps email and phone links, which contact pages need", () => {
    expect(sanitisePageBody('<a href="mailto:a@b.in">Mail</a>')).toContain(
      "mailto:a@b.in",
    );
    expect(sanitisePageBody('<a href="tel:+919876543210">Call</a>')).toContain(
      "tel:+919876543210",
    );
  });

  it("keeps a table, which refund and fee pages use", () => {
    const html =
      "<table><tbody><tr><td>Basic</td><td>7 days</td></tr></tbody></table>";
    expect(sanitisePageBody(html)).toBe(html);
  });

  it("drops styling and layout tags an editor shouldn't emit", () => {
    expect(sanitisePageBody('<div style="color:red">Hi</div>')).toBe("Hi");
    expect(sanitisePageBody('<iframe src="https://example.in"></iframe>')).toBe(
      "",
    );
  });
});
