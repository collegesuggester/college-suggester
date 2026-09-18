import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import { localizedName } from "./format";

/**
 * Every state and union territory, for forms that ask where someone is.
 *
 * Unlike the search filter, this is not limited to places that already have a
 * college: a counsellor in a state we don't list yet is still worth hearing
 * from.
 */
export const getStateOptions = cache(
  async (locale: string): Promise<{ value: string; label: string }[]> => {
    const states = await db.state.findMany({
      select: { slug: true, nameI18n: true },
    });

    return states
      .map((state) => ({
        value: state.slug,
        label: localizedName(state.nameI18n, locale),
      }))
      .filter((option) => option.label)
      .sort((a, b) => a.label.localeCompare(b.label, locale));
  },
);
