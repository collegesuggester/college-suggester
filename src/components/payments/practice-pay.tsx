"use client";

import { FlaskConical, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { payPractice } from "@/lib/payments/checkout-actions";

function Buttons({ payLabel }: { payLabel: string }) {
  const t = useTranslations("Checkout");
  const { pending } = useFormStatus();
  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      <Button
        type="submit"
        name="outcome"
        value="pay"
        variant="gold"
        size="lg"
        block
        loading={pending}
      >
        <Lock aria-hidden="true" className="size-4" />
        {payLabel}
      </Button>
      <Button
        type="submit"
        name="outcome"
        value="decline"
        variant="outline"
        size="lg"
        block
        disabled={pending}
      >
        {t("practiceDecline")}
      </Button>
    </div>
  );
}

/**
 * The practice gateway (development and tests only): stands in for the
 * payment window, so the whole flow can be tried without moving money. It
 * says so plainly, in case it is ever seen anywhere it shouldn't be.
 */
export function PracticePay({
  code,
  locale,
  payLabel,
}: {
  code: string;
  locale: string;
  payLabel: string;
}) {
  const t = useTranslations("Checkout");
  return (
    <form action={payPractice}>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="locale" value={locale} />
      <p className="flex gap-2 rounded-xl border border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <FlaskConical aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t("practiceNote")}
      </p>
      <Buttons payLabel={payLabel} />
    </form>
  );
}
