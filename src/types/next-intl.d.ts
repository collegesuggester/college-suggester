import type messages from "../../messages/en.json";
import type { routing } from "../i18n/routing";

// Type-safe translations: t("HomePage.typo") and unknown locales become compile errors.
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
