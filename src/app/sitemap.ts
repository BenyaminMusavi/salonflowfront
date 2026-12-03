import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { getAllApprovedSalonsForSitemap, SITEMAP_REVALIDATE } from "@/services/domains/salons/server/publicSalonData";
import { RouteAddress } from "@/shared/data/routeAddress";
import { absoluteUrl } from "@/shared/seo/site";
import { searchIndexingEnabled } from "@/shared/seo/siteConfig";
import { serverApiBase } from "@/shared/seo/serverApi";
import { businessPages } from "@/shared/seo/businessSeo";
import { getIndexableLocalPages, LOCAL_DISCOVERY_PATH } from "@/shared/seo/localDiscovery";
import { listPublicGuides } from "@/shared/seo/guides";

// Cache the complete snapshot as a unit. On regeneration failure this leaves the previous snapshot intact.
const getSitemapSalons = unstable_cache(async (apiBase: string | null) => {
  const salons = apiBase && await getAllApprovedSalonsForSitemap();
  if (!salons) throw new Error("Sitemap: complete public salon catalog unavailable");
  return salons.map(({ username }) => username?.trim()).filter(Boolean);
}, ["public-sitemap-salons"], { revalidate: SITEMAP_REVALIDATE, tags: ["salon-sitemap"] });

/**
 * Only indexable, canonical URLs: the home page, the unfiltered search page and each approved
 * salon's `/s/{username}`. No filtered search URLs, no Guid salon routes, nothing private.
 * No `lastModified`: the API exposes no edit date and an invented one would mislead crawlers.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!searchIndexingEnabled) return [];
  // Build artifacts can be created without access to the production API.
  await connection();
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl(RouteAddress.HOME.BASE) },
    { url: absoluteUrl(RouteAddress.SEARCH.BASE) },
    ...Object.values(businessPages).map(({ path }) => ({ url: absoluteUrl(path) })),
  ];

  const seen = new Set<string>();
  for (const username of await getSitemapSalons(serverApiBase())) {
    if (!username || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(username)) continue;
    const url = absoluteUrl(RouteAddress.SALONS.BY_USERNAME(username));
    if (seen.has(url)) continue;
    seen.add(url);
    entries.push({ url });
  }
  const localPages = await getIndexableLocalPages();
  if (localPages.length) {
    entries.push({ url: absoluteUrl(LOCAL_DISCOVERY_PATH) });
    entries.push(...localPages.map(({ path }) => ({ url: absoluteUrl(path) })));
  }
  const guides = await listPublicGuides();
  if (guides.length) {
    entries.push({ url: absoluteUrl(RouteAddress.GUIDES.BASE) });
    entries.push(...guides.map(({ slug, changedAt }) => ({
      url: absoluteUrl(RouteAddress.GUIDES.DETAILS(slug)),
      lastModified: changedAt,
    })));
  }

  return entries;
}
