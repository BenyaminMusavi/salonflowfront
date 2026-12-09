"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { RouteAddress } from "@/shared/data/routeAddress";
import { takeSalonListOrigin } from "@/shared/components/composites/layout/SalonListReturn";
import { confirmNavigation } from "./useUnsavedChanges";

/** Return to the destination declared by the current page. */
export function useSmartBack(href: string) {
  const router = useRouter();
  const lastBack = useRef(-Infinity);

  return () => {
    const now = performance.now();
    if (now - lastBack.current < 500) return;
    if (!confirmNavigation()) return;
    lastBack.current = now;
    const origin = href === RouteAddress.SEARCH.BASE ? takeSalonListOrigin() : undefined;
    router.replace(origin ?? href, { scroll: !origin });
  };
}
