import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { SECURITY_HEADERS } from "./src/lib/security/csp";

const nextConfig: NextConfig = {
  // Self-hosted on our own server (Docker): builds a minimal, self-contained server in .next/standalone.
  output: "standalone",
  // Don't advertise the framework in response headers.
  poweredByHeader: false,
  // Links to routes that don't exist become type errors.
  typedRoutes: true,
  // The same security headers on every response, images and build files
  // included, whatever sits in front (src/lib/security/csp.ts). The
  // Content-Security-Policy itself is per request, in src/proxy.ts.
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // Files read at run time that the build can't see through imports.
  outputFileTracingIncludes: {
    "/admin/leads/import/template": [
      "./docs/templates/College_Suggester_Lead_Import_Template.xlsx",
    ],
    "/admin/universities/import/template": [
      "./docs/templates/College_Suggester_University_Data_Template.xlsx",
    ],
    // The fonts drawn into PDF receipts and invoices.
    // (Brackets escaped: keys are globs matched against the route.)
    "/api/orders/\\[code\\]/receipt": ["./assets/fonts/*.ttf"],
    // sharp's image library (libvips) is DLL/.so files that its native
    // module loads without an import, so tracing leaves them out and sharp
    // falls back to its WebAssembly build. Ship the whole package installed
    // for the build's platform (Linux x64 in CI, as on the server).
    "/*": ["./node_modules/@img/**/*"],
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
