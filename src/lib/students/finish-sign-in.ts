import "server-only";

import type { Route } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { localizedPath } from "@/i18n/alternates";
import type { Locale } from "@/i18n/routing";
import { audit } from "@/lib/audit/audit";
import { removeExpiredSessions, startSession } from "@/lib/auth/session";
import { clientIp } from "@/lib/security/client-ip";

import { signInVerifiedStudent } from "./account";
import { safeStudentNext } from "./next-path";

/**
 * The end of every student sign-in, whichever way the number was proved (our
 * own code or Firebase's): find or create the account and link the enquiry
 * (account.ts), start a session, record it, and go on to where they were
 * headed. Returns only when the account can't sign in; otherwise redirects.
 */
export async function finishStudentSignIn({
  phone,
  locale,
  next,
}: {
  /** Already proved, in our format: "91XXXXXXXXXX". */
  phone: string;
  locale: Locale;
  next: FormDataEntryValue | null;
}): Promise<{ status: "error"; reason: "notStudentNumber" | "suspended" }> {
  const result = await signInVerifiedStudent(phone, locale);
  if (!result.ok) return { status: "error", reason: result.reason };

  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);
  await removeExpiredSessions();
  await startSession(result.userId, {
    ip: ip === "unknown" ? null : ip,
    userAgent: requestHeaders.get("user-agent"),
  });
  // The log names the lead code, never the student's name or number.
  const label = result.leadCode ? `Student (${result.leadCode})` : "Student";
  await audit(
    {
      action: "auth.sign_in",
      entityType: "account",
      entityId: result.userId,
      entityLabel: label,
      summary: `${label} signed in with a mobile code.`,
    },
    { id: result.userId, name: label, role: "student" },
  );

  // Back to what they were doing, e.g. the plan they were buying (PAY-01).
  redirect(localizedPath(locale, safeStudentNext(next) ?? "/student") as Route);
}
