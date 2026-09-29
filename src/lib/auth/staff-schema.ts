import { z } from "@/lib/zod";

/**
 * Creating a staff account from the admin panel (A21, NFR-03). Only a Super
 * Admin may (capability "users.manage"), and only for the two everyday roles:
 * a Super Admin is made from the command line on the server, so nobody can
 * promote themselves or someone else through a web form. Pure, so every rule
 * is unit-tested.
 */

export const CREATABLE_STAFF_ROLES = ["admin", "content_editor"] as const;
export type CreatableStaffRole = (typeof CREATABLE_STAFF_ROLES)[number];

export const STAFF_ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  content_editor: "Content Editor",
};

/** What each role can do, in words, for the choice on the form. */
export const STAFF_ROLE_HELP: Record<CreatableStaffRole, string> = {
  admin:
    "Leads, partners, universities, content and settings. Not other staff accounts.",
  content_editor:
    "Universities, courses and website content only. Never sees student details or partners.",
};

export const staffSchema = z.object({
  name: z
    .string("Enter their name.")
    .trim()
    .min(2, "Enter their name.")
    .max(80, "The name can be at most 80 characters."),
  email: z
    .string("Enter their email address.")
    .trim()
    .toLowerCase()
    .max(254, "That email address is too long.")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."),
  role: z.enum(CREATABLE_STAFF_ROLES, "Choose a role."),
});

export type StaffValues = z.output<typeof staffSchema>;

export function parseStaff(input: unknown) {
  const result = staffSchema.safeParse(input);
  if (result.success) return { ok: true as const, values: result.data };

  const errors: Partial<Record<keyof StaffValues, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as keyof StaffValues] = issue.message;
    }
  }
  return { ok: false as const, errors };
}

/**
 * Why an account can't be suspended, or null. Nobody suspends themselves (a
 * locked-out last admin has no way back in), and the Super Admin account is
 * never suspended from the panel.
 */
export function suspendBlocker(input: {
  actorId: string;
  targetId: string;
  targetRole: string;
}): string | null {
  if (input.actorId === input.targetId) {
    return "You can't suspend your own account.";
  }
  if (input.targetRole === "super_admin") {
    return "A Super Admin account can't be suspended here.";
  }
  return null;
}
