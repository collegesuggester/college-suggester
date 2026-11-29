import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { HOMEPAGE_FIXED_SECTIONS } from "@/lib/content/content-order";
import { db } from "@/lib/db";

import { SectionRow } from "./section-row";

export const metadata: Metadata = { title: "Homepage sections" };

/** What each section is, in words the client uses. */
const SECTIONS: Record<string, { title: string; body: string }> = {
  hero: {
    title: "Top of the page",
    body: "The headline and the enquiry form. Always at the top.",
  },
  promo_slider: {
    title: "Highlights slider",
    body: "Slides that move on their own: your tagline, the college finder, compare, and plans from their real prices. Pauses when someone points at it.",
  },
  admission_types: {
    title: "Admissions we help with",
    body: "Engineering, medical, management, universities and counselling, with the trust strip (team, pan-India support).",
  },
  search: { title: "Search box", body: "Search colleges by name." },
  college_list_form: {
    title: "Enquiry form",
    body: "The form beside the headline. Always with the top of the page.",
  },
  popular_universities: {
    title: "Popular universities",
    body: "Colleges marked “Show on homepage” in their details.",
  },
  popular_courses: {
    title: "Popular courses",
    body: "Course fields with their courses.",
  },
  percentage_finder: {
    title: "College finder",
    body: "Invites students to find colleges by their marks.",
  },
  compare: {
    title: "Compare colleges",
    body: "Invites students to compare two colleges.",
  },
  how_it_works: { title: "How it works", body: "Three simple steps." },
  plans: { title: "Plans", body: "The live guidance plans." },
  why_choose: { title: "Why choose us", body: "Four reasons." },
  testimonials: {
    title: "Testimonials",
    body: "Only testimonials with consent on file. Left out on its own until there is one.",
  },
  faqs: { title: "Questions and answers", body: "The homepage questions." },
  final_cta: {
    title: "Closing invitation",
    body: "A last button to the enquiry form.",
  },
};

export default async function HomepageSectionsPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const rows = await db.homepageSection.findMany({
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { key: true, isVisible: true },
  });
  const movable = rows.filter((row) => !HOMEPAGE_FIXED_SECTIONS.has(row.key));

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link
          href="/admin/content"
          className="text-sm font-medium text-primary-700"
        >
          ← Content
        </Link>
        <h1 className="mt-2 text-xl font-bold">Homepage sections</h1>
        <p className="mt-1 text-sm text-gray-600">
          These appear below the headline and form, top to bottom. A section
          with nothing to show (no testimonial yet) is left out on its own. The
          numbers strip is set in Settings.
        </p>
      </div>
      <ul className="grid gap-2">
        {movable.map((row, index) => (
          <SectionRow
            key={row.key}
            sectionKey={row.key}
            title={SECTIONS[row.key]?.title ?? row.key}
            body={SECTIONS[row.key]?.body ?? ""}
            visible={row.isVisible}
            first={index === 0}
            last={index === movable.length - 1}
          />
        ))}
      </ul>
    </div>
  );
}
