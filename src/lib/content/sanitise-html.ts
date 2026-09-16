import sanitizeHtml from "sanitize-html";

/**
 * Cleaning rich text written in the admin panel before it reaches a page.
 *
 * Kept apart from the database code so it can be tested on its own: this is
 * the last thing standing between a compromised editor and a script running
 * in a visitor's browser.
 */

/**
 * What a rich-text editor may produce. Anything else is stripped, including
 * every script and event handler: the editor is supposed to clean its input,
 * and this makes sure a hole there can't become a hole here.
 */
const ALLOWED = {
  allowedTags: [
    "p",
    "br",
    "strong",
    "em",
    "u",
    "s",
    "blockquote",
    "ul",
    "ol",
    "li",
    "h2",
    "h3",
    "h4",
    "a",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "hr",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  // No javascript: or data: links, whatever the editor allowed.
  allowedSchemes: ["http", "https", "mailto", "tel"],
  transformTags: {
    // A link off our site opens safely, without handing over the tab.
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }, true),
  },
} satisfies sanitizeHtml.IOptions;

export function sanitisePageBody(body: string): string {
  return sanitizeHtml(body, ALLOWED);
}
