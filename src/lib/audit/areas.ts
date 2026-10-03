/**
 * The names the activity log uses (A22). One list, so the log's filter, its
 * labels and every call that writes to it agree; a mistyped name fails the
 * type check instead of writing an entry nobody can find. Pure.
 */

/** What an entry is about, and what the activity page calls it. */
export const ENTITY_TYPES = {
  account: "Accounts and sign-in",
  university: "Universities",
  university_course: "University courses and fees",
  cutoff: "Cutoffs",
  catalogue_import: "University imports",
  course: "Courses",
  course_category: "Fields of study",
  lead: "Leads",
  lead_import: "Lead imports",
  partner: "Partners",
  partner_application: "Partner applications",
  setting: "Settings",
  page: "Pages",
  landing_page: "Landing pages",
  homepage_section: "Homepage sections",
  homepage_faq: "Homepage FAQs",
  testimonial: "Testimonials",
  menu_item: "Menus",
  plan: "Plans",
  order: "Orders and payments",
  blog_post: "Blog",
} as const;

export type EntityType = keyof typeof ENTITY_TYPES;

export function isEntityType(value: string): value is EntityType {
  return Object.hasOwn(ENTITY_TYPES, value);
}

/** The first half of an action name: "university" in "university.update". */
export const ACTION_AREAS = [
  "auth",
  "student",
  "staff",
  "settings",
  "university",
  "university_date",
  "university_faq",
  "university_logo",
  "university_photo",
  "scholarship",
  "course_row",
  "cutoff",
  "catalogue_import",
  "course",
  "course_category",
  "lead",
  "lead_import",
  "partner",
  "partner_application",
  "page",
  "landing_page",
  "homepage_section",
  "homepage_faq",
  "testimonial",
  "menu_item",
  "plan",
  "payment",
  "blog",
] as const;

export type ActionArea = (typeof ACTION_AREAS)[number];

/** "area.verb", e.g. "university.update". */
export type AuditAction = `${ActionArea}.${string}`;

/** The database's own rule for an action name, checked here too. */
export const ACTION_SHAPE = /^[a-z_]+\.[a-z_]+$/;

/** "university.update" → "update"; for the activity page's badges. */
export function actionVerb(action: string): string {
  return action.slice(action.indexOf(".") + 1).replaceAll("_", " ");
}
