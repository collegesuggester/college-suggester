import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { db } from "@/lib/db";

import { type Capability, can, type Role } from "./permissions";
import {
  createSessionToken,
  hashSessionToken,
  looksLikeSessionToken,
  SESSION_COOKIE,
  sessionExpiry,
} from "./session-token";

/**
 * Signed-in sessions.
 *
 * The session is a row in the database, not just a signed cookie, so that
 * suspending an account or signing someone out takes effect on their very next
 * request (PRT-10). Every page that matters asks this module, and it asks the
 * database — there is no "trusted" copy of the role in the cookie.
 */

export type SignedInUser = {
  id: string;
  name: string;
  email: string | null;
  role: Role;
  mustChangePassword: boolean;
};

/** Marks a session as expired for everyone, e.g. after signing out. */
async function deleteSessionByHash(tokenHash: string): Promise<void> {
  await db.session.deleteMany({ where: { tokenHash } });
}

/**
 * Who is signed in, or null.
 *
 * Cached per request, so a page and its actions can ask freely. A session for
 * a suspended account is treated as no session at all, and removed on the way
 * out so it can't be reused.
 */
export const getSignedInUser = cache(async (): Promise<SignedInUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!looksLikeSessionToken(token)) return null;

  const tokenHash = hashSessionToken(token);
  const session = await db.session.findUnique({
    where: { tokenHash },
    select: {
      expiresAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          mustChangePassword: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt <= new Date() || session.user.status !== "active") {
    await deleteSessionByHash(tokenHash);
    return null;
  }

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
    mustChangePassword: session.user.mustChangePassword,
  };
});

/** True when the signed-in user may do this. */
export async function currentUserCan(capability: Capability): Promise<boolean> {
  const user = await getSignedInUser();
  return user ? can(user.role, capability) : false;
}

/** Starts a session and puts its token in the browser's cookie jar. */
export async function startSession(
  userId: string,
  context: { ip?: string | null; userAgent?: string | null } = {},
): Promise<void> {
  const token = createSessionToken();
  const expiresAt = sessionExpiry();

  await db.session.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
      ip: context.ip ?? null,
      userAgent: context.userAgent?.slice(0, 300) ?? null,
    },
  });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // never readable by scripts
    sameSite: "lax", // survives a normal link, not a cross-site form post
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/** Ends this browser's session, in the database and in the cookie jar. */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;

  if (looksLikeSessionToken(token)) {
    await deleteSessionByHash(hashSessionToken(token));
  }
  jar.delete(SESSION_COOKIE);
}

/** Signs someone out of every browser — used when an account is suspended. */
export async function endAllSessionsFor(userId: string): Promise<void> {
  await db.session.deleteMany({ where: { userId } });
}

/**
 * Housekeeping: sessions that have already expired are dead weight. Called
 * from sign-in, which is often enough and costs nothing noticeable.
 */
export async function removeExpiredSessions(): Promise<void> {
  await db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
}
