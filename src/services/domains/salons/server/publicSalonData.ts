import { API_ADDRESS } from "@/services/common/apiAddress";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { ISalon } from "../types/salon.type";
import type { IBranchService } from "../types/booking-browse.type";
import type { IPublicSalonProduct } from "@/services/domains/salon-products/types/salon-products.type";
import type { ISalonCard } from "../types/salons.type";
import type { IServiceType } from "@/services/domains/service-type/types/service-type.type";
import type { IReview } from "@/services/domains/reviews/types/reviews.type";
import { serverApiGet, type ServerApiResult } from "@/shared/seo/serverApi";

/**
 * Server cache windows (seconds). A salon's own page carries prices and hours, so it is kept
 * short: an owner's edit is public within ~5 minutes. Lists and the sitemap change less often.
 * The CDN obeys the matching `s-maxage` Next sends (see `expireTime` in next.config.ts).
 */
export const SALON_PAGE_REVALIDATE = 300;
export const SALON_LIST_REVALIDATE = 300;
export const SITEMAP_REVALIDATE = 3600;

export function getPublicSalonByUsername(username: string): Promise<ServerApiResult<ISalon>> {
  return serverApiGet<ISalon>(API_ADDRESS.SALON.BY_USERNAME(username), {
    revalidate: SALON_PAGE_REVALIDATE,
    tags: ["salon", `salon-username:${username.toLowerCase()}`],
  });
}

const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getPublicSalonById(id: string): Promise<ServerApiResult<ISalon>> {
  // The API route only matches a Guid; anything else is a missing page, not an API error.
  if (!GUID_RE.test(id)) return Promise.resolve({ status: "not-found" });
  return serverApiGet<ISalon>(API_ADDRESS.SALON.BY_ID(id), {
    revalidate: SALON_PAGE_REVALIDATE,
    tags: ["salon", `salon-id:${id.toLowerCase()}`],
  });
}

export function getPublicBranchServices(branchPublicId: string): Promise<ServerApiResult<IBranchService[]>> {
  return serverApiGet<IBranchService[]>(API_ADDRESS.SALON.BRANCH_SERVICES(branchPublicId), {
    revalidate: SALON_PAGE_REVALIDATE,
    tags: ["salon", `branch:${branchPublicId.toLowerCase()}`],
  });
}

/** First page of a branch's customer-visible products. Empty list = hide the salon-page section. */
export function getPublicBranchProducts(
  branchPublicId: string,
  pageSize = 20
): Promise<ServerApiResult<TPagedResult<IPublicSalonProduct>>> {
  return serverApiGet<TPagedResult<IPublicSalonProduct>>(
    `${API_ADDRESS.SALON.BRANCH_PRODUCTS(branchPublicId)}?page=1&pageSize=${pageSize}`,
    {
      revalidate: SALON_PAGE_REVALIDATE,
      tags: ["salon", `branch-products:${branchPublicId.toLowerCase()}`],
    }
  );
}

/** First page of a salon's approved reviews (the public list only ever returns approved ones). */
export function getPublicSalonReviews(salonId: number, pageSize: number): Promise<ServerApiResult<TPagedResult<IReview>>> {
  return serverApiGet<TPagedResult<IReview>>(`${API_ADDRESS.REVIEWS.BASE}?salonId=${salonId}&page=1&pageSize=${pageSize}`, {
    revalidate: SALON_PAGE_REVALIDATE,
    tags: ["salon", `salon-reviews:${salonId}`],
  });
}

/** First page of approved salons with no filter / location — what a first-time visitor sees. */
export async function getApprovedSalonsFirstPage(pageSize: number): Promise<ISalonCard[] | null> {
  const res = await getApprovedSalonsPage(1, pageSize);
  return res.status === "ok" ? res.data.items : null;
}

export async function getApprovedSalonsPage(page: number, pageSize: number) {
  const res = await serverApiGet<TPagedResult<ISalonCard>>(
    `${API_ADDRESS.SALON.APPROVED}?page=${page}&pageSize=${pageSize}`,
    { revalidate: SALON_LIST_REVALIDATE, tags: ["salon-list"] }
  );
  if (res.status === "ok" && (!Array.isArray(res.data.items) || typeof res.data.hasNext !== "boolean")) {
    return { status: "error", reason: "invalid-salon-page" } as const;
  }
  return res;
}

export async function getServiceTypes(): Promise<IServiceType[] | null> {
  const res = await serverApiGet<IServiceType[]>(API_ADDRESS.SERVICE_TYPE.BASE, {
    revalidate: SITEMAP_REVALIDATE,
    tags: ["service-types"],
  });
  return res.status === "ok" ? res.data : null;
}

const SITEMAP_PAGE_SIZE = 50;
const SITEMAP_MAX_PAGES = 200;

/**
 * Every approved salon (the list endpoint only ever returns approved, publicly visible ones).
 * `null` when a complete listing could not be read.
 */
export async function getAllApprovedSalonsForSitemap(): Promise<ISalonCard[] | null> {
  const all: ISalonCard[] = [];
  for (let page = 1; page <= SITEMAP_MAX_PAGES; page++) {
    const path = `${API_ADDRESS.SALON.APPROVED}?page=${page}&pageSize=${SITEMAP_PAGE_SIZE}`;
    const read = () =>
      serverApiGet<TPagedResult<ISalonCard>>(path, {
        // The sitemap caches the complete run. Each refresh reads the full catalog afresh.
        revalidate: 0,
        timeoutMs: 15000,
      });
    // One retry: a slow moment of the API should not publish a sitemap without salons for an hour.
    let res = await read();
    if (res.status === "error") res = await read();
    if (res.status !== "ok" || !Array.isArray(res.data.items) || typeof res.data.hasNext !== "boolean") return null;
    all.push(...res.data.items);
    if (!res.data.hasNext) return all;
  }
  return null;
}
