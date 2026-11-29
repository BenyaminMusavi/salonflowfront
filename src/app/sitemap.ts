import type { MetadataRoute } from "next";
import { getAllApprovedSalonsForSitemap } from "@/services/domains/salons/server/publicSalonData";
import { RouteAddress } from "@/shared/data/routeAddress";
import { absoluteUrl } from "@/shared/seo/site";

/** Rebuilt at most hourly. Must be a literal; keep equal to SITEMAP_REVALIDATE. */
export const revalidate = 3600;

/**
 * Only indexable, canonical URLs: the home page, the unfiltered search page and each approved
 * salon's `/s/{username}`. No filtered search URLs, no Guid salon routes, nothing private.
 * No `lastModified`: the API exposes no edit date and an invented one would mislead crawlers.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl(RouteAddress.HOME.BASE), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl(RouteAddress.SEARCH.BASE), changeFrequency: "daily", priority: 0.8 },
  ];

  const salons = await getAllApprovedSalonsForSitemap();
  const seen = new Set<string>();
  for (const salon of salons ?? []) {
    const username = salon.username?.trim();
    if (!username) continue;
    const url = absoluteUrl(RouteAddress.SALONS.BY_USERNAME(username));
    if (seen.has(url)) continue;
    seen.add(url);
    entries.push({ url, changeFrequency: "weekly", priority: 0.7 });
  }

  return entries;
}
