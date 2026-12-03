import { cache } from "react";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { GuideDraft } from "@/services/domains/seo/seoGuides.service";
import { serverApiGet } from "./serverApi";

export type GuideSummary = Pick<GuideDraft, "title" | "description" | "category"> & {
  slug: string;
  publishedAt: string;
  changedAt: string;
};

type PublicGuide = GuideSummary & GuideDraft;

export const listPublicGuides = cache(async () => {
  const result = await serverApiGet<GuideSummary[]>(API_ADDRESS.SEO_GUIDES.PUBLIC, { revalidate: 0 });
  if (result.status !== "ok" || !Array.isArray(result.data)) throw new Error("Public guide catalog unavailable");
  return result.data;
});

export const getPublicGuide = cache(async (slug: string) => {
  if (slug.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const result = await serverApiGet<PublicGuide>(API_ADDRESS.SEO_GUIDES.PUBLIC_GUIDE(slug), { revalidate: 0 });
  if (result.status === "not-found") return null;
  if (result.status !== "ok") throw new Error("Public guide unavailable");
  return result.data;
});
