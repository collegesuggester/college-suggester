import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

// Shown (with a 404 status) for unknown addresses in any language.
export default function NotFound() {
  const t = useTranslations("NotFound");

  return (
    <main className="container-page py-24 text-center">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-4 text-lg">{t("description")}</p>
      <Link href="/" className={buttonVariants({ className: "mt-8" })}>
        {t("backHome")}
      </Link>
    </main>
  );
}
