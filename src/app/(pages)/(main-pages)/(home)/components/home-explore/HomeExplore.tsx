"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchCategories from "@/app/(pages)/(main-pages)/search/components/search-categories/SearchCategories";
import SearchCardGrid from "@/app/(pages)/(main-pages)/search/components/search-card-grid/SearchCardGrid";
import { useQueryApprovedSalons } from "@/services/domains/salons/hooks/useQueryApprovedSalons";
import { useQueryServiceTypes } from "@/services/domains/service-type/hooks/useQueryServiceTypes";
import { RouteAddress } from "@/shared/data/routeAddress";
import type { ISalonCard } from "@/services/domains/salons/types/salons.type";
import type { IServiceType } from "@/services/domains/service-type/types/service-type.type";

const HOME_SALONS = 6;

/**
 * Home's browse part: categories (tap → search filtered by that service) and a short salon grid
 * with «همه» to the search page. Same components as the search page.
 */
interface HomeExploreProps {
  /** Server-read data (SSR) shown until the client copies arrive; never written into the query cache. */
  initialSalons?: ISalonCard[];
  initialServiceTypes?: IServiceType[];
}

export default function HomeExplore({ initialSalons, initialServiceTypes }: HomeExploreProps) {
  const router = useRouter();
  const types = useQueryServiceTypes();
  // Same params as the carousel above, so both share one request.
  const salons = useQueryApprovedSalons({ page: 1, pageSize: 8 });
  const items = (salons.data?.data?.items ?? initialSalons ?? []).slice(0, HOME_SALONS);
  const categories = types.data?.data ?? initialServiceTypes ?? [];

  return (
    <>
      <SearchCategories
        categories={categories}
        isLoading={types.isLoading && !initialServiceTypes}
        isError={types.isError && !initialServiceTypes}
        onSelect={(id) =>
          router.push(
            id != null
              ? `${RouteAddress.SEARCH.BASE}?${new URLSearchParams({ serviceTypePublicId: String(id) })}`
              : RouteAddress.SEARCH.BASE
          )
        }
      />
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-safe-area">
          <h2 className="text-[16px] font-bold text-foreground">سالن‌ها</h2>
          <Link href={RouteAddress.SEARCH.BASE} className="text-[13px] font-semibold text-primary">
            همه
          </Link>
        </div>
        <SearchCardGrid
          salons={items}
          isLoading={salons.isLoading && !initialSalons}
          isError={salons.isError && !initialSalons}
        />
      </section>
    </>
  );
}
