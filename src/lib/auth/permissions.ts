/**
 * Who may do what (docs/03 §2).
 *
 * One list, used by every page and every action, so a permission can't be
 * spelled one way in the menu and another way in the code that matters. Pure,
 * so the table itself is unit-tested.
 */

export const ROLES = [
  "super_admin",
  "admin",
  "content_editor",
  "partner",
  "student",
] as const;

export type Role = (typeof ROLES)[number];

export const CAPABILITIES = [
  /** See the leads list and any lead's detail. */
  "leads.read",
  /** Change status, remarks and follow-up dates. */
  "leads.write",
  /** Give a lead to a partner, or move it. */
  "leads.assign",
  /** Import, export, add, archive, erase or delete leads: admin data operations. */
  "leads.import",
  /** Universities, courses, pages, menus, homepage sections. */
  "content.write",
  /** Approve, suspend and credential partners. */
  "partners.manage",
  /** Contact details, stats, tracking IDs. */
  "settings.write",
  /** Create and suspend staff accounts. */
  "users.manage",
  /** Read the activity log: who changed what (A22). */
  "audit.read",
  /** See orders and payments, and export them (PAY). Money: never editors or partners. */
  "payments.read",
  /** Record offline payments, complete or cancel a plan (ADM-03). */
  "payments.manage",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

/**
 * A partner's "leads.read" is their own leads only — the query layer scopes
 * that, not this table. Content editors deliberately cannot see leads at all
 * (docs/03 §2), because they are outside helpers who work on the catalogue.
 */
const BY_ROLE: Record<Role, readonly Capability[]> = {
  super_admin: CAPABILITIES,
  admin: [
    "leads.read",
    "leads.write",
    "leads.assign",
    "leads.import",
    "content.write",
    "partners.manage",
    "settings.write",
    "audit.read",
    "payments.read",
    "payments.manage",
  ],
  content_editor: ["content.write"],
  partner: ["leads.read", "leads.write"],
  student: [],
};

export function can(role: Role, capability: Capability): boolean {
  return BY_ROLE[role].includes(capability);
}

/** Everyone who signs in to the admin panel. */
export function isStaff(role: Role): boolean {
  return (
    role === "super_admin" || role === "admin" || role === "content_editor"
  );
}

/** Where someone lands after signing in. */
export function homePathFor(role: Role): string {
  if (isStaff(role)) return "/admin";
  return role === "partner" ? "/partner" : "/student";
}
