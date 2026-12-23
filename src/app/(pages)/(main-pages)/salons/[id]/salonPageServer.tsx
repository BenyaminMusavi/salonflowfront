import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ISalon } from "@/services/domains/salons/types/salon.type";
import type { IBranchService } from "@/services/domains/salons/types/booking-browse.type";
import type { IPublicSalonProduct } from "@/services/domains/salon-products/types/salon-products.type";
import { getPublicBranchProducts, getPublicBranchServices, getPublicSalonReviews } from "@/services/domains/salons/server/publicSalonData";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { IReview } from "@/services/domains/reviews/types/reviews.type";
import type { ServerApiResult } from "@/shared/seo/serverApi";
import { buildSalonJsonLd, buildSalonMetadata } from "@/shared/seo/salonSeo";
import { absoluteUrl, NOINDEX_ROBOTS } from "@/shared/seo/site";
import { RouteAddress } from "@/shared/data/routeAddress";
import JsonLd from "@/shared/seo/JsonLd";
import SalonsDetailView, { type SalonDetailSource } from "./SalonsDetailView";

/**
 * Shared server side of `/s/{username}` (canonical) and `/salons/{id}` (same page, canonical
 * points at the username URL). The salon is read anonymously, so a pending / suspended salon is
 * a 404 here; its owner still sees it through the client fallback in the route's not-found.tsx.
 */

export interface SalonPageData {
  salon: ISalon;
  branchPublicId: string | null;
  services: IBranchService[] | null;
  products: TPagedResult<IPublicSalonProduct> | null;
  /** First page of approved reviews; null when it could not be read (the browser loads it then). */
  reviews: TPagedResult<IReview> | null;
}

/** Same first page the reviews section asks for. */
export const SALON_REVIEWS_PAGE_SIZE = 10;

/** First active branch — the same one the page shows prices and amenities for by default. */
function defaultBranchId(salon: ISalon): string | null {
  const branches = salon.branches ?? [];
  return (branches.find((b) => b.publicId && b.isActive !== false) ?? branches.find((b) => b.publicId))?.publicId ?? null;
}

export async function loadSalonPageData(result: ServerApiResult<ISalon>): Promise<SalonPageData> {
  if (result.status === "not-found") notFound();
  if (result.status === "error") {
    // 5xx (not 404): a passing API outage must not drop the page from the index. With ISR the
    // last good copy keeps being served while regeneration fails.
    throw new Error(`Salon page: API unavailable (${result.reason})`);
  }
  const salon = result.data;
  const branchPublicId = defaultBranchId(salon);
  const [services, products, reviews] = await Promise.all([
    branchPublicId ? getPublicBranchServices(branchPublicId) : null,
    branchPublicId ? getPublicBranchProducts(branchPublicId) : null,
    salon.salonId ? getPublicSalonReviews(salon.salonId, SALON_REVIEWS_PAGE_SIZE) : null,
  ]);
  return {
    salon,
    branchPublicId,
    services: services?.status === "ok" ? services.data.filter((s) => s.offeringPublicId) : null,
    products: products?.status === "ok" ? products.data : null,
    reviews: reviews?.status === "ok" ? reviews.data : null,
  };
}

export async function salonPageMetadata(result: ServerApiResult<ISalon>): Promise<Metadata> {
  if (result.status === "not-found") return { title: "سالن پیدا نشد", robots: NOINDEX_ROBOTS };
  if (result.status === "error") return {};
  const { salon, services } = await loadSalonPageData(result);
  return buildSalonMetadata(salon, services);
}

export function SalonPageContent({ data, source }: { data: SalonPageData; source: SalonDetailSource }) {
  const salon = buildSalonJsonLd(data.salon, data.services, data.reviews?.items);
  return (
    <>
      <JsonLd data={salon} />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "خانه", item: absoluteUrl(RouteAddress.HOME.BASE) },
          { "@type": "ListItem", position: 2, name: "سالن‌ها", item: absoluteUrl(RouteAddress.SEARCH.BASE) },
          { "@type": "ListItem", position: 3, name: salon.name, item: salon.url },
        ],
      }} />
      <SalonsDetailView
        source={source}
        initialSalon={data.salon}
        initialBranchServices={
          data.branchPublicId && data.services
            ? { branchPublicId: data.branchPublicId, items: data.services }
            : undefined
        }
        initialBranchProducts={
          data.branchPublicId && data.products
            ? { branchPublicId: data.branchPublicId, page: data.products }
            : undefined
        }
        initialReviews={data.reviews ?? undefined}
      />
    </>
  );
}
