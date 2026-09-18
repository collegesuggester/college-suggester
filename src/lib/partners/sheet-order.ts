/**
 * The order of a partner's Lead Sheet. Pure, so the rule that decides which
 * student a counsellor calls first is tested rather than trusted.
 */

type Sortable = {
  isNew: boolean;
  nextFollowUpAt: Date | null;
  assignedAt: Date | null;
  name: string;
};

const FAR_FUTURE = Number.MAX_SAFE_INTEGER;

/** New first, then the soonest follow-up, then the most recently given. */
export function sortSheet<T extends Sortable>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;

    const aDue = a.nextFollowUpAt?.getTime() ?? FAR_FUTURE;
    const bDue = b.nextFollowUpAt?.getTime() ?? FAR_FUTURE;
    if (aDue !== bDue) return aDue - bDue;

    const aGiven = a.assignedAt?.getTime() ?? 0;
    const bGiven = b.assignedAt?.getTime() ?? 0;
    if (aGiven !== bGiven) return bGiven - aGiven;

    return a.name.localeCompare(b.name, "en");
  });
}
