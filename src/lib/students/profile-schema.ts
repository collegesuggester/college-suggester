import { routing } from "@/i18n/routing";
import { z } from "@/lib/zod";

/**
 * What a student can change in My Profile (DASH-02): their name, an optional
 * email, and the language their messages come in (I18N-10). The mobile number
 * is the sign-in itself, so it isn't editable here. Pure, so it is
 * unit-tested; the messages are keys into the "Student" translations.
 */

const schema = z.object({
  name: z.string().trim().min(2, "error_name").max(80, "error_name"),
  email: z
    .string()
    .trim()
    .max(254, "error_email")
    .refine((value) => value === "" || z.email().safeParse(value).success, {
      message: "error_email",
    }),
  preferredLocale: z.enum(routing.locales),
});

export type StudentProfile = {
  name: string;
  email: string | null;
  preferredLocale: (typeof routing.locales)[number];
};

/** Keys into the "Student" translations. */
export type ProfileError = "error_name" | "error_email";
export type ProfileErrors = Partial<Record<keyof StudentProfile, ProfileError>>;

export function parseStudentProfile(
  input: Record<string, string>,
): { ok: true; values: StudentProfile } | { ok: false; errors: ProfileErrors } {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const errors: ProfileErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof StudentProfile;
      errors[key] ??= key === "email" ? "error_email" : "error_name";
    }
    return { ok: false, errors };
  }
  return {
    ok: true,
    values: {
      name: parsed.data.name,
      email: parsed.data.email || null,
      preferredLocale: parsed.data.preferredLocale,
    },
  };
}
