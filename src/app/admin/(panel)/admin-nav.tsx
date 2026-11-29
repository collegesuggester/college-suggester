"use client";

import {
  Activity,
  BookOpen,
  ChartColumn,
  FileText,
  Handshake,
  Inbox,
  IndianRupee,
  LayoutDashboard,
  MessageCircleQuestionMark,
  Settings,
  University,
  UserCog,
} from "lucide-react";
import type { Route } from "next";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";

import { isActiveSection } from "./active-section";

/**
 * The admin sections. One <nav> for every screen size: a vertical sidebar
 * list with group headings from large screens up, a row of swipeable tabs on
 * phones. The links (and their names) are the same either way, so a link a
 * person or a test looks for is always there.
 */

const ICONS = {
  dashboard: LayoutDashboard,
  leads: Inbox,
  questions: MessageCircleQuestionMark,
  payments: IndianRupee,
  partners: Handshake,
  reports: ChartColumn,
  universities: University,
  courses: BookOpen,
  content: FileText,
  settings: Settings,
  staff: UserCog,
  activity: Activity,
} as const;

export type AdminNavIcon = keyof typeof ICONS;
export type AdminNavLink = { href: Route; label: string; icon: AdminNavIcon };
export type AdminNavGroup = { title: string; links: AdminNavLink[] };

/** A small pulse while the clicked section loads (pages are made per request). */
function Pending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "ms-auto hidden size-1.5 shrink-0 rounded-full bg-gold-400 transition-opacity lg:block",
        pending ? "animate-pulse opacity-100" : "opacity-0",
      )}
    />
  );
}

export function AdminNav({
  groups,
  className,
}: {
  groups: AdminNavGroup[];
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin sections"
      className={cn(
        "-mx-4 flex snap-x [scrollbar-width:none] gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:block lg:space-y-6 lg:overflow-x-visible lg:overflow-y-auto lg:px-0 lg:pb-0",
        className,
      )}
    >
      {groups.map((group) => (
        <div key={group.title} className="contents lg:block">
          <p className="hidden px-3 pb-2 text-[11px] font-semibold tracking-[0.12em] text-primary-200/70 uppercase lg:block">
            {group.title}
          </p>
          <div className="contents lg:grid lg:gap-0.5">
            {group.links.map((link) => {
              const Icon = ICONS[link.icon];
              const active = isActiveSection(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex min-h-10 shrink-0 snap-start items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors lg:min-h-10 lg:gap-3 lg:rounded-lg lg:px-3",
                    active
                      ? "bg-white text-navy-950 shadow-sm lg:bg-white/12 lg:text-white lg:shadow-[inset_3px_0_0_var(--color-gold-400)]"
                      : "bg-white/8 text-primary-100 hover:bg-white/15 hover:text-white lg:bg-transparent lg:hover:bg-white/8",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-4 shrink-0 lg:size-[18px]",
                      active
                        ? "text-primary-700 lg:text-gold-300"
                        : "text-primary-200 group-hover:text-white",
                    )}
                  />
                  <span>{link.label}</span>
                  <Pending />
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
