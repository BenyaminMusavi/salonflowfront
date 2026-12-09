import { RouteAddress } from "../data/routeAddress";

const panel = RouteAddress.DASHBOARD;
export const SALON_PANEL_ALIASES = new Map<string, string>([
  [panel.ANALYTICS, panel.REPORTS],
  [panel.Z_REPORT, panel.FINANCE],
  [panel.SALON_INFO, panel.SALON],
]);

export function resolveSalonPanelAlias(href: string): string {
  const separator = href.search(/[?#]/);
  const pathname = separator === -1 ? href : href.slice(0, separator);
  const destination = SALON_PANEL_ALIASES.get(pathname);
  if (!destination) return href;
  return separator === -1 ? destination : destination + href.slice(separator);
}

/**
 * True for salon-panel routes (`/dashboard/...`). Only requests made from these pages
 * carry the `X-Salon-Id` header (ADR-0012); customer, onboarding and admin pages never do.
 */
export function isSalonPanelPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const base = RouteAddress.DASHBOARD.BASE;
  return pathname === base || pathname.startsWith(`${base}/`);
}
