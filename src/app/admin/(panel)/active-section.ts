/**
 * Which admin section is on screen, for the menu's highlight. Pure, so it is
 * unit-tested: every page must light up exactly one section.
 *
 * Leads is /admin itself plus its lead pages; Reports covers every report;
 * any other section owns its own address and everything under it.
 */
export function isActiveSection(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin" || pathname.startsWith("/admin/leads");
  }
  if (href.startsWith("/admin/reports")) {
    return pathname.startsWith("/admin/reports");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
