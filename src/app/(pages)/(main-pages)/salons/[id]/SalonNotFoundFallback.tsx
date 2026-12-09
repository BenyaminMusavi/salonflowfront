"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import TopNavigation from "@/shared/components/composites/layout/top-navigation/TopNavigation";
import { useTokenStore } from "@/services/authentication-store/useTokenStore";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { RouteAddress } from "@/shared/data/routeAddress";
import SalonsDetailView, { type SalonDetailSource } from "./SalonsDetailView";

function sourceFromPath(pathname: string): SalonDetailSource | null {
  const byUsername = /^\/s\/([^/]+)\/?$/.exec(pathname);
  if (byUsername) {
    try {
      return { username: decodeURIComponent(byUsername[1]) };
    } catch {
      return { username: byUsername[1] };
    }
  }
  const byId = /^\/salons\/([^/]+)\/?$/.exec(pathname);
  return byId ? { id: byId[1] } : null;
}

/**
 * 404 of a salon page (real HTTP 404 + noindex for search engines). The server reads salons
 * anonymously, so a salon that is not public yet (pending review, suspended) lands here too —
 * a signed-in owner/staff member still sees their own salon through the authenticated client read.
 */
export default function SalonNotFoundFallback() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const isLoggedIn = useTokenStore((s) => s.isLoggedIn);
  const source = sourceFromPath(pathname);

  if (hydrated && isLoggedIn && source) return <SalonsDetailView source={source} />;

  return (
    <div className="-mt-20 flex flex-col pb-32">
      <TopNavigation fallbackHref={RouteAddress.SEARCH.BASE} variant="overlay" />
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <MagnifyingGlassIcon size={48} weight="bold" className="text-foreground-muted" />
        <h1 className="text-lg font-bold text-foreground">سالن پیدا نشد</h1>
        <p className="text-sm text-foreground-muted">
          این سالن وجود ندارد، هنوز منتشر نشده یا نشانی آن تغییر کرده است.
        </p>
        <Link
          href={RouteAddress.SEARCH.BASE}
          className="mt-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          جستجوی سالن‌ها
        </Link>
      </div>
    </div>
  );
}
