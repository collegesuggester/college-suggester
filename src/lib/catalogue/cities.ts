import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { slugify } from "@/lib/slug";

import { citySlugFor } from "./university-paths";

/**
 * Finds a city in a state, or adds it — keeping city slugs unique across
 * India ("aurangabad", then "aurangabad-bihar"). Used by the university form
 * and the spreadsheet import, inside their transactions.
 */
export async function resolveCity(
  tx: Prisma.TransactionClient,
  cityName: string,
  state: { id: string; slug: string },
): Promise<string> {
  const base = slugify(cityName);
  const withState = `${base}-${state.slug}`;

  const existing = await tx.city.findFirst({
    where: { stateId: state.id, slug: { in: [base, withState] } },
    select: { id: true },
  });
  if (existing) return existing.id;

  const elsewhere = await tx.city.findUnique({
    where: { slug: base },
    select: { id: true },
  });
  const created = await tx.city.create({
    data: {
      slug: citySlugFor(cityName, state.slug, {
        takenByAnotherState: elsewhere !== null,
      }),
      stateId: state.id,
      nameI18n: { en: cityName },
    },
    select: { id: true },
  });
  return created.id;
}
