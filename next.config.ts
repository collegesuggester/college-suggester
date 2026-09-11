import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-hosted on our own server (Docker): builds a minimal, self-contained server in .next/standalone.
  output: "standalone",
  // Don't advertise the framework in response headers.
  poweredByHeader: false,
  // Links to routes that don't exist become type errors.
  typedRoutes: true,
};

export default nextConfig;
