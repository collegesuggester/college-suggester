import type { Locale } from "./routing";

/**
 * Each language's name written in its own script, as shown in the language
 * switcher (never translated: a Hindi reader looks for "हिन्दी").
 */
export const languageNames: Record<Locale, string> = {
  en: "English",
  hi: "हिन्दी",
  bn: "বাংলা",
  or: "ଓଡ଼ିଆ",
};
