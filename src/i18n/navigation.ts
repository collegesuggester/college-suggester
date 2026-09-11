import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

/**
 * Language-aware replacements for next/link and next/navigation.
 * Use these in public pages so links keep the visitor's language.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
