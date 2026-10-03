"use server";

import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { createRateLimiter } from "@/lib/security/rate-limit";

/**
 * Save or remove a university in "My colleges" (DASH-02). Only a signed-in
 * student, only a live university, only their own list: checked here, since
 * a Server Action can be called directly.
 */

export type ShortlistResult =
  | { status: "ok"; saved: boolean }
  | { status: "error"; reason: "signIn" | "notFound" | "tooMany" };

/** A student taps a few times; hundreds a minute is a script. */
const limiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

/** At most this many saved colleges: a shortlist, not the whole catalogue. */
const MAX_SAVED = 50;

export async function setShortlisted(
  universitySlug: string,
  save: boolean,
): Promise<ShortlistResult> {
  const user = await getSignedInUser();
  if (user?.role !== "student") return { status: "error", reason: "signIn" };
  if (!limiter.check(user.id).allowed) {
    return { status: "error", reason: "tooMany" };
  }

  const university = await db.university.findFirst({
    where: { slug: String(universitySlug), visibility: "live" },
    select: { id: true },
  });
  if (!university) return { status: "error", reason: "notFound" };

  const key = {
    studentUserId_universityId: {
      studentUserId: user.id,
      universityId: university.id,
    },
  };
  if (!save) {
    await db.shortlist.deleteMany({ where: key.studentUserId_universityId });
    return { status: "ok", saved: false };
  }

  const count = await db.shortlist.count({ where: { studentUserId: user.id } });
  if (count >= MAX_SAVED) return { status: "error", reason: "tooMany" };
  await db.shortlist.upsert({
    where: key,
    create: { studentUserId: user.id, universityId: university.id },
    update: {},
  });
  return { status: "ok", saved: true };
}
