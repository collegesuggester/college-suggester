"use client";

import { useEffect } from "react";

import { SMALL_SCREENS } from "./small-screens";

/**
 * Closes the <details> with this id on phones and tablets.
 *
 * A first page load is handled before paint by the inline script beside the
 * <details> (no flicker); this covers arriving by a link inside the site,
 * where that script doesn't run again.
 */
export function CollapseOnSmallScreens({ id }: { id: string }) {
  useEffect(() => {
    const details = document.getElementById(id);
    if (
      details instanceof HTMLDetailsElement &&
      window.matchMedia(SMALL_SCREENS).matches
    ) {
      details.open = false;
    }
  }, [id]);
  return null;
}
