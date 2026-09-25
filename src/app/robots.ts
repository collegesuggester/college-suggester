import type { MetadataRoute } from "next";

import { siteConfig } from "@/config/site";

/**
 * robots.txt (NFR-02). The logged-in areas and the lead thank-you page are
 * never for search results. A staging site sets SITE_NOINDEX=1 and asks every
 * crawler to stay away (it is also behind a password).
 */
export default function robots(): MetadataRoute.Robots {
  if (process.env.SITE_NOINDEX === "1") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/partner",
        "/student",
        "/api/",
        "/thank-you",
        "/hi/thank-you",
        "/bn/thank-you",
        "/or/thank-you",
      ],
    },
    sitemap: `${siteConfig.url.replace(/\/$/, "")}/sitemap.xml`,
  };
}
