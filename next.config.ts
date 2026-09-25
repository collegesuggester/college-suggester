import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Self-hosted on our own server (Docker): builds a minimal, self-contained server in .next/standalone.
  output: "standalone",
  // Don't advertise the framework in response headers.
  poweredByHeader: false,
  // Links to routes that don't exist become type errors.
  typedRoutes: true,
  // Files read at run time that the build can't see through imports.
  outputFileTracingIncludes: {
    "/admin/leads/import/template": [
      "./docs/templates/College_Suggester_Lead_Import_Template.xlsx",
    ],
    "/admin/universities/import/template": [
      "./docs/templates/College_Suggester_University_Data_Template.xlsx",
    ],
  },
  experimental: {
    serverActions: {
      // Image uploads in the admin panel: 5 MB per photo (the app checks
      // it again) plus the rest of the form. Next's default is 1 MB.
      bodySizeLimit: "6mb",
    },
  },
};

// Connects next-intl (reads src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
