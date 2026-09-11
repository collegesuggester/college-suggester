/** Site-wide constants. */
export const siteConfig = {
  /** Brand name: never translated. */
  name: "College Suggester",
  /**
   * Public base URL, used for absolute links (canonical, hreflang, sitemap).
   * Set NEXT_PUBLIC_SITE_URL in production, e.g. https://www.example.in
   */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;
