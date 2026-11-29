import {
  BadgeIndianRupee,
  ChevronRight,
  FileText,
  LayoutTemplate,
  Megaphone,
  Menu,
  MessageCircleQuestionMark,
  Newspaper,
  Quote,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/admin/page-header";
import { TONES } from "@/components/admin/tones";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Content" };

const AREAS = [
  {
    href: "/admin/content/homepage",
    title: "Homepage sections",
    body: "Show, hide and reorder what is on the homepage.",
    icon: LayoutTemplate,
    tone: "blue",
  },
  {
    href: "/admin/content/blog",
    title: "Blog",
    body: "Articles and guides, with categories and related universities.",
    icon: Newspaper,
    tone: "indigo",
  },
  {
    href: "/admin/content/pages",
    title: "Pages",
    body: "About, Contact, Terms, Privacy, Refund and Disclaimer.",
    icon: FileText,
    tone: "sky",
  },
  {
    href: "/admin/content/faqs",
    title: "Homepage questions",
    body: "The questions and answers on the homepage.",
    icon: MessageCircleQuestionMark,
    tone: "violet",
  },
  {
    href: "/admin/content/testimonials",
    title: "Testimonials",
    body: "Real student words, shown only with their consent.",
    icon: Quote,
    tone: "green",
  },
  {
    href: "/admin/content/landing-pages",
    title: "Landing pages",
    body: "Short campaign pages for ads, with the enquiry form.",
    icon: Megaphone,
    tone: "orange",
  },
  {
    href: "/admin/content/menus",
    title: "Menus",
    body: "Header and footer links: rename, hide, reorder.",
    icon: Menu,
    tone: "blue",
  },
  {
    href: "/admin/content/plans",
    title: "Plans",
    body: "Prices, features and which plan is most popular.",
    icon: BadgeIndianRupee,
    tone: "amber",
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
      <PageHeader
        icon={FileText}
        title="Content"
        description="What visitors read on the website. A change is live straight away."
      />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {AREAS.map(({ href, title, body, icon: Icon, tone }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex h-full flex-col rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lift"
            >
              <span
                className={cn(
                  "flex size-11 items-center justify-center rounded-xl ring-1",
                  TONES[tone],
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="mt-4 flex items-center justify-between gap-2 font-semibold text-ink">
                {title}
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-600"
                />
              </span>
              <span className="mt-1 block text-sm text-gray-600">{body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
