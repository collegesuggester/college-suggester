import "server-only";

import { db } from "@/lib/db";

import { followRedirects, MAX_REDIRECT_HOPS } from "./redirect-chain";

/**
 * Where an old address leads now, or null (ADM-09).
 *
 * Asked only after a page wasn't found, so a normal visit never pays for it.
 * Paths have no language prefix; the caller adds it back.
 */
export async function findRedirect(path: string): Promise<string | null> {
  const steps = new Map<string, string>();
  let current = path;

  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop++) {
    const row = await db.slugRedirect.findUnique({
      where: { fromPath: current },
      select: { toPath: true },
    });
    if (!row || steps.has(current)) break;
    steps.set(current, row.toPath);
    current = row.toPath;
  }

  const target = followRedirects(path, (from) => steps.get(from));
  if (target) {
    // Counted so the client can see which old links still bring visitors.
    // Never allowed to break the redirect itself.
    void db.slugRedirect
      .update({ where: { fromPath: path }, data: { hits: { increment: 1 } } })
      .catch(() => {});
  }
  return target;
}
