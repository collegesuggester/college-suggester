/**
 * URL slug: lowercase English letters, digits and single hyphens (slugs are
 * English in every language, docs/03 §1).
 *   "C.V. Raman Global University" -> "c-v-raman-global-university"
 *   "Siksha 'O' Anusandhan"        -> "siksha-o-anusandhan"
 *   "Chennai (Kattankulathur)"     -> "chennai-kattankulathur"
 * Returns "" when nothing usable remains (e.g. text only in Hindi script);
 * callers must reject empty slugs.
 */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "") // apostrophes join words: 'O' -> o
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * University slug: short (or full) name plus city, unless the name already
 * contains the city: ("KIIT", "Bhubaneswar") -> "kiit-bhubaneswar",
 * ("Amity Noida", "Noida") -> "amity-noida".
 */
export function universitySlug(name: string, city: string): string {
  const base = slugify(name);
  const citySlug = slugify(city);
  if (!citySlug) return base;

  const baseParts = base.split("-");
  const alreadyHasCity = citySlug
    .split("-")
    .every((part) => baseParts.includes(part));
  return alreadyHasCity ? base : `${base}-${citySlug}`;
}
