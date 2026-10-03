import { Mail, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AskQuestionForm } from "@/components/support/ticket-parts";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSignedInUser } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { formatPhone, telHref, whatsAppHref } from "@/lib/contact";
import { getContactDetails } from "@/lib/content/site-settings";
import { listTickets } from "@/lib/support/tickets";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("supportTitle") };
}

const STATUS_STYLES = {
  open: "bg-amber-100 text-amber-800",
  answered: "bg-green-100 text-green-800",
  closed: "bg-gray-100 text-gray-700",
} as const;

/**
 * Support (DASH-02, R12): ask a question in writing, which the student's
 * mentor or the office answers here, or reach the office directly. Only the
 * contact details the client has entered are shown (TRUST-04).
 */
export default async function StudentSupportPage({
  params,
}: PageProps<"/[locale]/student/support">) {
  const { locale } = await params;
  const user = await getSignedInUser();
  const [t, contact, tickets] = await Promise.all([
    getTranslations("Student"),
    getContactDetails(),
    user ? listTickets(user) : [],
  ]);
  const call = telHref(contact.phone);
  const whatsApp = whatsAppHref(contact.whatsapp);
  const hasAny = Boolean(call ?? whatsApp ?? contact.email);
  const day = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className="grid gap-6">
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-bold">{t("supportTitle")}</h1>
        <p className="mt-1 text-gray-600">{t("askIntro")}</p>
        <div className="mt-5">
          <AskQuestionForm
            locale={locale}
            words={{
              subject: t("askSubject"),
              label: t("askMessage"),
              send: t("askSend"),
              sent: t("replySent"),
              errors: {
                subject: t("askError_subject"),
                message: t("askError_message"),
                tooMany: t("askError_tooMany"),
                signIn: t("askError_signIn"),
                notFound: t("askError_notFound"),
              },
            }}
          />
        </div>
      </section>

      <section aria-labelledby="questions-heading">
        <h2 id="questions-heading" className="text-lg font-bold">
          {t("yourQuestions")}
        </h2>
        {tickets.length === 0 ? (
          <p className="mt-2 text-gray-600">{t("noQuestions")}</p>
        ) : (
          <ul aria-label={t("yourQuestions")} className="mt-3 grid gap-2">
            {tickets.map((ticket) => (
              <li key={ticket.code}>
                <Link
                  href={`/student/support/${ticket.code}`}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 hover:border-primary-200 hover:shadow-lift"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">
                      {ticket.subject}
                    </span>
                    <span className="block text-sm text-gray-500">
                      {ticket.code} · {day.format(ticket.lastMessageAt)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      STATUS_STYLES[ticket.status],
                    )}
                  >
                    {t(`ticket_${ticket.status}`)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold">{t("reachUs")}</h2>
        <p className="mt-1 text-gray-600">{t("supportIntro")}</p>
        {hasAny ? (
          <div className="mt-4 flex flex-wrap gap-3">
            {call && (
              <a href={call} className={buttonVariants({ variant: "outline" })}>
                <Phone aria-hidden="true" className="size-4" />
                {t("callUs")} · {formatPhone(contact.phone)}
              </a>
            )}
            {whatsApp && (
              <a
                href={whatsApp}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "whatsapp" })}
              >
                <MessageCircle aria-hidden="true" className="size-4" />
                {t("whatsappUs")}
              </a>
            )}
            {contact.email && (
              <a
                href={`mailto:${contact.email}`}
                className={buttonVariants({ variant: "outline" })}
              >
                <Mail aria-hidden="true" className="size-4" />
                {t("emailUs")}
              </a>
            )}
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-surface-alt px-4 py-3 text-gray-600">
            {t("noContact")}
          </p>
        )}
      </section>
    </div>
  );
}
