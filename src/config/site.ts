/** Site-wide constants. */
export const siteConfig = {
  /** Brand name: never translated. */
  name: "College Suggester",
  /**
   * Other ways people write the name, for search engines (structured data):
   * Google uses them to tie a search for "collegesuggester" to this site.
   */
  alternateNames: ["CollegeSuggester", "collegesuggester.com"],
  /** The logo, for structured data and link previews (480x297 PNG). */
  logo: { path: "/brand/logo.png", width: 480, height: 297 },
  /**
   * Public base URL, used for absolute links (canonical, hreflang, sitemap).
   * Set NEXT_PUBLIC_SITE_URL in production, e.g. https://www.example.in
   */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;
