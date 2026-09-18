import { slugify } from "@/lib/slug";

/**
 * Addresses of catalogue pages, and where an old address should send people
 * (ADM-09). Pure, so the rules are unit-tested.
 *
 * Paths are stored without a language prefix ("/universities/kiit-bhubaneswar");
 * the page adds "/hi", "/bn" or "/or" when it redirects.
 */

export function universityPath(slug: string): string {
  return `/universities/${slug}`;
}

export function statePath(slug: string): string {
  return `/universities/state/${slug}`;
}

export function cityPath(slug: string): string {
  return `/universities/city/${slug}`;
}

export const ALL_UNIVERSITIES_PATH = "/universities";

/**
 * A city's slug is unique across India. Most cities keep their plain name;
 * a second city of the same name in another state gets the state added,
 * like "aurangabad-bihar" next to "aurangabad" (docs/04).
 */
export function citySlugFor(
  cityName: string,
  stateSlug: string,
  { takenByAnotherState }: { takenByAnotherState: boolean },
): string {
  const base = slugify(cityName);
  return takenByAnotherState ? `${base}-${stateSlug}` : base;
}

export type RedirectOption = { path: string; label: string };

/**
 * Where an archived university's page can send its visitors: somewhere close
 * to what they were looking for, never a dead end. The city first, because
 * someone looking at one college in Bhubaneswar most likely wants another.
 */
export function archiveRedirectOptions(place: {
  citySlug: string;
  cityName: string;
  stateSlug: string;
  stateName: string;
}): RedirectOption[] {
  return [
    {
      path: cityPath(place.citySlug),
      label: `Colleges in ${place.cityName}`,
    },
    {
      path: statePath(place.stateSlug),
      label: `Colleges in ${place.stateName}`,
    },
    { path: ALL_UNIVERSITIES_PATH, label: "All universities" },
  ];
}

/**
 * Redirects only ever point inside the catalogue. Anything else — another
 * site, "//evil.example", a path with "..", odd characters — is refused, so a
 * tampered form can't turn our address into a link to somewhere else.
 */
export function isCatalogueRedirectTarget(path: string): boolean {
  return (
    path === ALL_UNIVERSITIES_PATH ||
    /^\/universities\/(?:(?:state|city)\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)
  );
}
