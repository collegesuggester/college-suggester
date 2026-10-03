import "server-only";

import { getTranslations } from "next-intl/server";

import { siteConfig } from "@/config/site";
import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/notifications/email";

/**
 * Who hears about a new message on a question. A student wrote: their
 * mentor (the partner holding their lead), or the office if they have none
 * yet. Someone answered: the student, in their language, if they gave an
 * email. The email says there is a reply, not what it says: the thread is
 * read signed in. Never throws; written to the server log until the email
 * provider is set up.
 */
export async function notifyTicketMessage(
  code: string,
  from: "student" | "staff",
): Promise<void> {
  try {
    const ticket = await db.supportTicket.findUnique({
      where: { code },
      select: {
        subject: true,
        student: {
          select: {
            name: true,
            email: true,
            preferredLocale: true,
            studentLead: {
              select: {
                code: true,
                email: true,
                assignedPartner: {
                  select: { email: true, status: true, name: true },
                },
              },
            },
          },
        },
      },
    });
    if (!ticket) return;
    const base = siteConfig.url.replace(/\/$/, "");
    const lead = ticket.student.studentLead;

    if (from === "student") {
      const mentor = lead?.assignedPartner;
      const text = [
        `${lead?.code ?? "A student"} asked a question: "${ticket.subject}" (${code}).`,
        "",
        "Read and answer it here:",
        mentor?.status === "active"
          ? `${base}/partner/questions/${code}`
          : `${base}/admin/support/${code}`,
      ].join("\n");
      const subject = `Student question ${code}: ${ticket.subject}`;
      if (mentor?.status === "active" && mentor.email) {
        await sendEmail({ to: mentor.email, subject, text });
        return;
      }
      const team = (process.env.LEAD_ALERT_EMAIL ?? "")
        .split(",")
        .map((address) => address.trim())
        .filter(Boolean);
      if (team.length === 0) {
        console.info(`[student question — email not configured]\n${text}`);
      }
      for (const to of team) await sendEmail({ to, subject, text });
      return;
    }

    const email = ticket.student.email ?? lead?.email;
    if (!email) return;
    const locale =
      routing.locales.find((l) => l === ticket.student.preferredLocale) ??
      routing.defaultLocale;
    const t = await getTranslations({ locale, namespace: "SupportEmail" });
    await sendEmail({
      to: email,
      subject: t("subject", { code }),
      text: [
        t("body", { subject: ticket.subject }),
        `${base}${localizedPath(locale, `/student/support/${code}`)}`,
        "",
        t("signOff"),
      ].join("\n"),
    });
  } catch (error) {
    console.error("The question notice could not be sent.", code, error);
  }
}
