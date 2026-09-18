import type { Metadata } from "next";
import type { ReactNode } from "react";

import { fontVariables } from "../fonts";
import "../globals.css";

/**
 * The Partner Panel's own root layout.
 *
 * Outside `[locale]` like the admin panel, and excluded from language routing
 * in src/proxy.ts. English for now; Hindi is the suggested second language for
 * partners and is an open question with the client (docs/02 §4 8a).
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Partner Panel — College Suggester",
    template: "%s — Partner Panel",
  },
  robots: { index: false, follow: false },
};

export default function PartnerRootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en" className={`${fontVariables} antialiased`}>
      <body className="min-h-dvh bg-gray-50">{children}</body>
    </html>
  );
}
