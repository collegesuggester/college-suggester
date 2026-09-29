import "server-only";

import { headers } from "next/headers";

import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/security/client-ip";

import { type AuditActor, type AuditEntry, recordAudit } from "./record";

export type { AuditEntry } from "./record";

/**
 * Records what the signed-in person just did (A22). Call it after the change
 * has been saved, with the facts the change was made from.
 *
 * A failure to write the log is reported to the server log but never undoes
 * or blocks the change itself: the person's work is already saved, and
 * telling them it failed would be untrue. (The log's own rules, like the
 * action's shape, are still checked in the tests.)
 *
 * `actor` is only for sign-in, where the session doesn't exist yet.
 */
export async function audit(
  entry: AuditEntry,
  actor?: AuditActor,
): Promise<void> {
  try {
    const who: AuditActor | null =
      actor ??
      (await getSignedInUser().then((user) =>
        user ? { id: user.id, name: user.name, role: user.role } : null,
      ));
    if (!who) return;
    const ip = clientIp(await headers());
    await recordAudit(db, who, entry, ip === "unknown" ? null : ip);
  } catch (error) {
    console.error("Audit log write failed", entry.action, error);
  }
}
