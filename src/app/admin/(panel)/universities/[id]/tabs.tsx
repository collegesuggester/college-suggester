"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Details · Courses and fees · Dates · Scholarships · FAQs · Images */
export function UniversityTabs({
  id,
  counts,
}: {
  id: string;
  counts: {
    courses: number;
    importantDates: number;
    scholarships: number;
    faqs: number;
    images: number;
    cutoffs: number;
  };
}) {
  const pathname = usePathname();
  const base = `/admin/universities/${id}`;
  const part = (path: string, label: string, count: number) => ({
    href: `${base}/${path}`,
    label: `${label} (${count})`,
    current: pathname.startsWith(`${base}/${path}`),
  });
  const tabs = [
    { href: base, label: "Details", current: pathname === base },
    part("courses", "Courses and fees", counts.courses),
    part("dates", "Dates", counts.importantDates),
    part("cutoffs", "Cutoffs", counts.cutoffs),
    part("scholarships", "Scholarships", counts.scholarships),
    part("faqs", "FAQs", counts.faqs),
    part("images", "Images", counts.images),
  ];

  return (
    <nav
      aria-label="Parts of this university"
      className="flex gap-1 overflow-x-auto border-b border-gray-200"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href as `/admin/universities/${string}`}
          aria-current={tab.current ? "page" : undefined}
          className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap ${
            tab.current
              ? "border-primary-700 text-primary-700"
              : "border-transparent text-gray-600 hover:text-ink"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
