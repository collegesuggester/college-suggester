"use client";

import { MessageCircle, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";

/**
 * The Partner Panel's two sections as tabs. Partners mostly work from their
 * phones, so the tabs are big enough to tap and share the row evenly there.
 */
export function PartnerNav({ waiting }: { waiting: number }) {
  const pathname = usePathname();
  const tabs = [
    {
      href: "/partner" as const,
      label: "Students",
      icon: UsersRound,
      active: pathname === "/partner",
    },
    {
      href: "/partner/questions" as const,
      label: "Questions",
      icon: MessageCircle,
      active: pathname.startsWith("/partner/questions"),
    },
  ];

  return (
    <nav
      aria-label="Partner sections"
      className="flex w-full gap-1 rounded-xl bg-gray-100 p-1 sm:w-auto"
    >
      {tabs.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all sm:flex-none",
            active
              ? "bg-white text-primary-700 shadow-sm ring-1 ring-gray-200"
              : "text-gray-600 hover:bg-white/70 hover:text-ink",
          )}
        >
          <Icon aria-hidden="true" className="size-4" />
          {label}
          {label === "Questions" && waiting > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 text-xs leading-5 font-bold text-white">
              {waiting}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
