import type { Metadata } from "next";
import type { ReactNode } from "react";

import { fontVariables } from "../fonts";
import "../globals.css";

/**
 * The admin panel's own root layout.
 *
 * It sits outside `[locale]` on purpose: staff pages are English only
 * (docs/01 §2.18) and are excluded from language routing in src/proxy.ts, so
 * `/admin` is never `/hi/admin`.
 *
 * Every page here reads and writes the client's data, so the whole area is
 * rendered per request and kept out of search engines.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Admin — College Suggester", template: "%s — Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fontVariables} antialiased`}>
      <body className="min-h-dvh bg-gray-50">{children}</body>
    </html>
  );
}
