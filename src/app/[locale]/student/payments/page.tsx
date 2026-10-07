import { ArrowRight, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import { cn } from "@/lib/cn";
import { listStudentPayments } from "@/lib/payments/payment-lists";
import { paiseToRupees } from "@/lib/payments/rules";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("navPayments") };
}

const STATUS_STYLES: Record<string, string> = {
  paid: "bg-green-100 text-green-800",
  created: "bg-amber-100 text-amber-800",
  refunded: "bg-violet-100 text-violet-800",
  partially_refunded: "bg-violet-100 text-violet-800",
};

/**
 * Payment History (DASH-02): every order the student has made, newest first.
 * An unpaid one can be paid from its page; a declined attempt says so.
 */
export default async function StudentPaymentsPage({
  params,
}: PageProps<"/[locale]/student/payments">) {
  const { locale } = await params;
  const user = await getSignedInUser();
  const [t, payments] = await Promise.all([
    getTranslations("Student"),
    user ? listStudentPayments(user.id) : [],
  ]);
  const day = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("paymentsTitle")}</h1>
        <p className="mt-1 text-gray-600">{t("paymentsIntro")}</p>
      </div>

      {payments.length === 0 ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs sm:p-10">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <ReceiptText aria-hidden="true" className="size-6" />
          </span>
          <p className="mt-4 text-gray-700">{t("noPayments")}</p>
          <Link
            href="/plans"
            className={buttonVariants({ variant: "gold", className: "mt-5" })}
          >
            {t("seePlans")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      ) : (
        <ul aria-label={t("paymentsTitle")} className="grid gap-3">
          {payments.map((payment) => {
            const status =
              payment.status === "created" && payment.lastAttemptFailed
                ? "failedAttempt"
                : payment.status;
            return (
              <li key={payment.code}>
                <Link
                  href={`/student/orders/${payment.code}`}
                  className="group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-gray-200 bg-white p-4 transition hover:border-primary-200 hover:shadow-lift"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink group-hover:text-primary-700">
                      {payment.planName}
                    </p>
                    <p className="mt-0.5 text-sm text-gray-500">
                      <span className="font-mono">{payment.code}</span> ·{" "}
                      {day.format(payment.paidAt ?? payment.createdAt)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      status === "failedAttempt"
                        ? "bg-red-50 text-red-800"
                        : (STATUS_STYLES[payment.status] ??
                            "bg-gray-100 text-gray-800"),
                    )}
                  >
                    {t(`payment_${status}`)}
                  </span>
                  <span className="text-lg font-bold text-ink">
                    {formatRupees(paiseToRupees(payment.amountPaise))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
