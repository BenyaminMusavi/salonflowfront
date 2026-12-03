import { RouteAddress } from "@/shared/data/routeAddress";

export const SEARCH_PAGE_SIZE = 20;

const filterKeys = [
  "search", "serviceTypePublicId", "minPrice", "maxPrice", "minRating",
  "genderType", "radiusKm", "amenities", "sort", "view",
];

export function isInteractiveSearch(params: Record<string, string | string[] | undefined>): boolean {
  return filterKeys.some((key) => Boolean(params[key]));
}

export function searchPageHref(page: number): string {
  const base = RouteAddress.SEARCH.BASE;
  return page === 1 ? base : `${base}?page=${page}`;
}
