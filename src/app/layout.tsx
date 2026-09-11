import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "College Suggester",
  description:
    "Explore top universities, courses, fees, eligibility and admission guidance in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
