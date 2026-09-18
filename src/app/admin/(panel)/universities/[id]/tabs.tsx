"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Details · Courses and fees — the parts of one university. */
export function UniversityTabs({
  id,
  courseCount,
}: {
  id: string;
  courseCount: number;
}) {
  const pathname = usePathname();
  const base = `/admin/universities/${id}`;
  const tabs = [
    { href: base, label: "Details", current: pathname === base },
    {
      href: `${base}/courses`,
      label: `Courses and fees (${courseCount})`,
      current: pathname.startsWith(`${base}/courses`),
    },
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
