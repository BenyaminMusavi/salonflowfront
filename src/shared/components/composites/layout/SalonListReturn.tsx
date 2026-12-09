"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { RouteAddress } from "@/shared/data/routeAddress";

const salonPath = /^\/(?:s|salons)\/[\w-]+$/;
const locationPath = /^\/locations\/[^/]+$/;
let origin: { destination: string; href: string; scroll: number } | undefined;
let restore: typeof origin;

export function takeSalonListOrigin() {
  if (!origin || location.pathname !== origin.destination) return;
  restore = origin;
  origin = undefined;
  return restore.href;
}

/** Records ordinary same-tab salon links without adding parameters to crawlable URLs. */
export default function SalonListReturn() {
  const pathname = usePathname();
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      if (link.hasAttribute("data-salon-list-return")) return;
      const destination = new URL(link.href);
      if (destination.origin !== location.origin) return;
      origin = undefined;
      if (!salonPath.test(destination.pathname)) return;
      const { pathname, search } = location;
      if (pathname !== RouteAddress.SEARCH.BASE && !locationPath.test(pathname)) return;
      origin = { destination: destination.pathname, href: pathname + search, scroll: window.scrollY };
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!restore || restore.href !== location.pathname + location.search) return;
    const { scroll } = restore;
    restore = undefined;
    const frame = requestAnimationFrame(() => window.scrollTo(0, scroll));
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
