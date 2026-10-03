import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Content" };

const AREAS = [
  {
    href: "/admin/content/homepage",
    title: "Homepage sections",
    body: "Show, hide and reorder what is on the homepage.",
  },
  {
    href: "/admin/content/blog",
    title: "Blog",
    body: "Articles and guides, with categories and related universities.",
  },
  {
    href: "/admin/content/pages",
    title: "Pages",
    body: "About, Contact, Terms, Privacy, Refund and Disclaimer.",
  },
  {
    href: "/admin/content/faqs",
    title: "Homepage questions",
    body: "The questions and answers on the homepage.",
  },
  {
    href: "/admin/content/testimonials",
    title: "Testimonials",
    body: "Real student words, shown only with their consent.",
  },
  {
    href: "/admin/content/landing-pages",
    title: "Landing pages",
    body: "Short campaign pages for ads, with the enquiry form.",
  },
  {
    href: "/admin/content/menus",
    title: "Menus",
    body: "Header and footer links: rename, hide, reorder.",
  },
  {
    href: "/admin/content/plans",
    title: "Plans",
    body: "Prices, features and which plan is most popular.",
  },
] as const;

/** Everything on the public site that the client writes and arranges (A15). */
export default async function ContentHubPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-xl font-bold">Content</h1>
        <p className="mt-1 text-sm text-gray-600">
          What visitors read on the website. A change is live straight away.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {AREAS.map((area) => (
          <li key={area.href}>
            <Link
              href={area.href}
              className="block h-full rounded-lg border border-gray-200 bg-white p-4 hover:border-primary-300 hover:bg-primary-50"
            >
              <span className="font-semibold text-ink">{area.title}</span>
              <span className="mt-1 block text-sm text-gray-600">
                {area.body}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
