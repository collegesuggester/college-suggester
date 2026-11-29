import {
  ArrowLeft,
  BellRing,
  Handshake,
  Inbox,
  ListChecks,
  type LucideIcon,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  University,
  UsersRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { LogoImage } from "@/components/layout/wordmark";
import { siteConfig } from "@/config/site";

/**
 * The frame around every sign-in and password page for staff and partners.
 *
 * Large screens: the brand on the left (the homepage's navy-to-blue gradient,
 * what this area is for) and the form on the right. Phones: the form card on
 * the same gradient, like the student sign-in, so the whole product feels like
 * one site. Only facts about the product are listed: no numbers (TRUST-04).
 */

type Audience = "staff" | "partner";

const SIDES: Record<
  Audience,
  {
    eyebrow: string;
    title: string;
    points: { icon: LucideIcon; text: string }[];
  }
> = {
  staff: {
    eyebrow: "The office",
    title: "Every enquiry, partner and college in one place.",
    points: [
      {
        icon: Inbox,
        text: "Every enquiry in one inbox, with where it came from",
      },
      {
        icon: UsersRound,
        text: "Give students to partners and follow each one",
      },
      { icon: University, text: "Colleges, fees and pages live in minutes" },
      {
        icon: ShieldCheck,
        text: "Every change recorded, every sign-in secure",
      },
    ],
  },
  partner: {
    eyebrow: "Partner Panel",
    title: "Guide students to the right college. We handle the rest.",
    points: [
      { icon: ListChecks, text: "All your students in one simple list" },
      { icon: PhoneCall, text: "Call or WhatsApp a student in one tap" },
      { icon: BellRing, text: "A reminder of your follow-ups every morning" },
      { icon: Wallet, text: "Payment links that count the sale as yours" },
    ],
  },
};

export function AuthShell({
  audience,
  title,
  intro,
  children,
  footer,
}: {
  audience: Audience;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  /** Links below the form: the other sign-in, Join as Partner… */
  footer?: ReactNode;
}) {
  const side = SIDES[audience];
  const AudienceIcon = audience === "partner" ? Handshake : ShieldCheck;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* The brand: large screens only. */}
      <aside className="relative isolate hidden overflow-hidden p-10 text-white bg-hero lg:flex lg:flex-col xl:p-14">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <div
          aria-hidden="true"
          className="absolute top-1/3 -right-28 -z-10 size-96 rounded-full bg-primary-400/25 blur-3xl"
        />
        <Link
          href={{ pathname: "/" }}
          className="inline-flex w-fit rounded-2xl bg-white px-3 py-2 shadow-lg ring-1 ring-white/40 transition-transform hover:-translate-y-0.5"
        >
          <LogoImage className="h-12 sm:h-12" />
        </Link>

        <div className="my-auto max-w-md py-12 motion-safe:animate-rise">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-gold-300 backdrop-blur-sm">
            <Sparkles aria-hidden="true" className="size-4" />
            {side.eyebrow}
          </p>
          <p className="mt-5 font-heading text-4xl leading-tight font-bold text-white xl:text-[2.6rem]">
            {side.title}
          </p>
          <span
            aria-hidden="true"
            className="mt-6 block h-1.5 w-20 rounded-full bg-linear-to-r from-gold-300 to-gold-500"
          />
          <ul className="mt-8 grid gap-4">
            {side.points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-gold-300 ring-1 ring-white/15 backdrop-blur-sm">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="text-primary-100">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="flex items-center gap-2 text-sm text-primary-200">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
          Secure sign-in. Suspending an account signs it out everywhere at once.
        </p>
      </aside>

      {/* The form. */}
      <main className="relative isolate flex min-h-dvh flex-col px-4 py-5 sm:px-8 lg:bg-gray-50 lg:px-12">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-hero lg:hidden"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-dots lg:hidden"
        />

        <div className="flex items-center justify-between gap-3">
          <Link
            href={{ pathname: "/" }}
            className="rounded-xl bg-white px-2.5 py-1.5 shadow-md lg:hidden"
          >
            <LogoImage className="h-9 sm:h-10" />
          </Link>
          <Link
            href={{ pathname: "/" }}
            className="ms-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-white/90 transition-colors hover:bg-white/10 hover:text-white lg:text-gray-600 lg:hover:bg-gray-200/60 lg:hover:text-ink"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to website
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md rounded-2xl border-t-4 border-t-gold-400 bg-white p-6 shadow-xl ring-1 ring-navy-950/5 motion-safe:animate-rise sm:p-8">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
              <AudienceIcon aria-hidden="true" className="size-6" />
            </span>
            <h1 className="mt-5 text-2xl font-bold sm:text-[1.75rem]">
              {title}
            </h1>
            {intro && <div className="mt-2 text-gray-600">{intro}</div>}
            {children}
            {footer && (
              <div className="mt-8 border-t border-gray-100 pt-6 text-center text-sm text-gray-600">
                {footer}
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-white/70 lg:text-gray-500">
          © {new Date().getFullYear()} {siteConfig.name}
        </p>
      </main>
    </div>
  );
}
