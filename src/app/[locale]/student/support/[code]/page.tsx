import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import {
  CloseButton,
  ReplyForm,
  ThreadView,
} from "@/components/support/ticket-parts";
import { Link } from "@/i18n/navigation";
import { getSignedInUser } from "@/lib/auth/session";
import { getTicket } from "@/lib/support/tickets";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/student/support/[code]">): Promise<Metadata> {
  const { code } = await params;
  return { title: code };
}

/** One of the student's questions and its answers (R12). Theirs only. */
export default async function StudentTicketPage({
  params,
}: PageProps<"/[locale]/student/support/[code]">) {
  const { locale, code } = await params;
  const user = await getSignedInUser();
  const ticket = user ? await getTicket(user, code) : null;
  if (!ticket?.isOwner) notFound();

  const t = await getTranslations("Student");
  const when = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
  const closed = ticket.status === "closed";

  return (
    <div className="grid gap-5">
      <Link
        href="/student/support"
        className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t("allQuestions")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{ticket.subject}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {ticket.code} · {t(`ticket_${ticket.status}`)}
          </p>
        </div>
        <CloseButton
          code={ticket.code}
          closed={closed}
          words={{ close: t("closeQuestion"), reopen: t("reopenQuestion") }}
        />
      </div>

      <ThreadView
        label={t("conversation")}
        readerIsStudent
        messages={ticket.thread.map((message) => ({
          id: message.id,
          authorName: message.fromStudent ? t("you") : message.authorName,
          fromStudent: message.fromStudent,
          when: when.format(message.createdAt),
          body: message.body,
        }))}
      />

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
        <ReplyForm
          code={ticket.code}
          words={{
            label: closed ? t("replyReopens") : t("replyLabel"),
            send: t("replySend"),
            sent: t("replySent"),
            errors: {
              message: t("askError_message"),
              tooMany: t("askError_tooMany"),
              signIn: t("askError_signIn"),
              notFound: t("askError_notFound"),
            },
          }}
        />
      </div>
    </div>
  );
}
