import { cache } from "react";
import { z } from "zod";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { ISalonCard } from "@/services/domains/salons/types/salons.type";
import { getServiceTypes } from "@/services/domains/salons/server/publicSalonData";
import { serverApiGet } from "./serverApi";

const slug = z.string().max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const entrySchema = z.object({
  slug,
  provinceId: z.uuid(),
  cityId: z.uuid(),
  districtId: z.uuid().optional(),
  serviceTypeId: z.uuid().optional(),
  introduction: z.string().trim().min(80).max(1200),
  minimumSalons: z.number().int().min(2).max(20).default(3),
});
type Entry = z.output<typeof entrySchema>;
type NamedLocation = { publicId: string; name: string };
type Page = {
  path: string;
  title: string;
  introduction: string;
  salons: ISalonCard[];
  eligible: boolean;
};

export const LOCAL_DISCOVERY_PATH = "/locations";

export function resolveLocalRegistry(raw: string | undefined): Entry[] {
  if (!raw?.trim()) return [];
  const entries = z.array(entrySchema).max(30).parse(JSON.parse(raw));
  const slugs = new Set<string>();
  const locations = new Set<string>();
  const introductions = new Set<string>();
  for (const entry of entries) {
    const identity = [entry.cityId, entry.districtId, entry.serviceTypeId].join("/").toLowerCase();
    const copy = entry.introduction.normalize("NFKC").replace(/[\s‌]+/g, " ");
    if (slugs.has(entry.slug) || locations.has(identity) || introductions.has(copy)) {
      throw new Error("LOCAL_SEO_PAGES_JSON contains duplicate slugs, targets or introductions");
    }
    slugs.add(entry.slug);
    locations.add(identity);
    introductions.add(copy);
  }
  return entries;
}

export function getLocalRegistry() {
  return resolveLocalRegistry(process.env.LOCAL_SEO_PAGES_JSON);
}

async function listLocations(path: string): Promise<NamedLocation[]> {
  const result = await serverApiGet<NamedLocation[]>(path, { revalidate: 3600 });
  if (result.status !== "ok" || !Array.isArray(result.data)) {
    throw new Error("Local discovery: geographic catalog unavailable");
  }
  return result.data;
}

function matchesId(value: string | number, expected: string) {
  return String(value).toLowerCase() === expected.toLowerCase();
}

export const readLocalPage = cache(async (slugValue: string): Promise<Page | null> => {
  const entry = getLocalRegistry().find(({ slug }) => slug === slugValue);
  if (!entry) return null;

  const [provinces, serviceTypes] = await Promise.all([
    listLocations(API_ADDRESS.LOCATIONS.PROVINCES),
    entry.serviceTypeId ? getServiceTypes() : [],
  ]);
  const province = provinces.find((p) => matchesId(p.publicId, entry.provinceId));
  if (!province?.name) return null;
  if (!serviceTypes) throw new Error("Local discovery: service catalog unavailable");
  const service = serviceTypes.find((s) => entry.serviceTypeId && matchesId(s.id, entry.serviceTypeId));
  if (entry.serviceTypeId && !service?.name) return null;
  const cityQuery = new URLSearchParams({ provincePublicId: entry.provinceId });
  const cities = await listLocations(`${API_ADDRESS.LOCATIONS.CITIES}?${cityQuery}`);
  const city = cities.find((c) => matchesId(c.publicId, entry.cityId));
  if (!city?.name) return null;
  const districts = entry.districtId ? await listLocations(API_ADDRESS.LOCATIONS.DISTRICTS(entry.cityId)) : [];
  const district = districts.find((d) => entry.districtId && matchesId(d.publicId, entry.districtId));
  if (entry.districtId && !district?.name) return null;

  const filters = new URLSearchParams({ cityPublicId: entry.cityId, page: "1", pageSize: "20" });
  if (entry.districtId) filters.set("districtPublicId", entry.districtId);
  if (entry.serviceTypeId) filters.set("serviceTypePublicId", entry.serviceTypeId);
  const catalog = await serverApiGet<TPagedResult<ISalonCard>>(`${API_ADDRESS.SALON.APPROVED}?${filters}`, {
    revalidate: 300, tags: ["salon-list"],
  });
  if (catalog.status !== "ok" || !Array.isArray(catalog.data.items)) {
    throw new Error("Local discovery: public salon catalog unavailable");
  }

  const seen = new Set<string>();
  const salons = catalog.data.items.filter((salon) => {
    const username = salon.username;
    if (!username || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(username) || !salon.name?.trim() || !salon.branchPublicId || seen.has(username)) return false;
    seen.add(username);
    return true;
  });
  const usefulSalons = salons.filter((salon) => salon.services?.trim());
  return {
    path: `${LOCAL_DISCOVERY_PATH}/${entry.slug}`,
    title: `${service?.name ?? "سالن‌های زیبایی و پیرایش"} در ${[district?.name, city.name].filter(Boolean).join("، ")}`,
    introduction: entry.introduction,
    salons,
    eligible: usefulSalons.length >= entry.minimumSalons,
  };
});

export const getIndexableLocalPages = cache(async () => {
  const entries = getLocalRegistry();
  const pages: Page[] = [];
  // Bound the upstream load for a registry refreshed by a crawler.
  for (const { slug } of entries) {
    const page = await readLocalPage(slug);
    if (page?.eligible) pages.push(page);
  }
  return pages;
});
