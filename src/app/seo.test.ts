import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ISalonCard } from "@/services/domains/salons/types/salons.type";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { ServerApiResult } from "@/shared/seo/serverApi";

vi.mock("next/cache", () => ({ unstable_cache: (read: () => unknown) => read }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/shared/seo/serverApi", () => ({ serverApiBase: () => "https://api.example.test" }));
vi.mock("@/shared/seo/guides", () => ({ listPublicGuides: async () => [] }));
const getAll = vi.fn<() => Promise<ISalonCard[] | null>>();
const getPage = vi.fn<(page: number, size: number) => Promise<ServerApiResult<TPagedResult<ISalonCard>>>>();
vi.mock("@/services/domains/salons/server/publicSalonData", () => ({
  getAllApprovedSalonsForSitemap: () => getAll(),
  getApprovedSalonsPage: (page: number, size: number) => getPage(page, size),
  SITEMAP_REVALIDATE: 3600,
}));
// next/font is a build-time transform; outside Next it is just a class name.
vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-ravi" }) }));
vi.mock("@/shared/styles/globals.css", () => ({}));

import robots from "./robots";
import sitemap from "./sitemap";
import { metadata as rootMetadata } from "./layout";
import SearchPage, { generateMetadata as searchMetadata } from "./(pages)/(main-pages)/search/page";
import { absoluteUrl, SITE_URL } from "@/shared/seo/site";
import { resolveSiteOrigin } from "@/shared/seo/siteConfig";
import nextConfig from "../../next.config";

describe("robots.txt", () => {
  it("blocks the signed-in areas and points at the sitemap", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.allow).toBe("/");
    expect(rule.disallow).toEqual(expect.arrayContaining(["/dashboard", "/admin", "/onboarding"]));
    // Public pages must stay crawlable.
    for (const path of ["/s/", "/search", "/salons/"]) {
      expect((rule.disallow as string[]).some((d) => path.startsWith(d))).toBe(false);
    }
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});

describe("public search pagination", () => {
  beforeEach(() => getPage.mockReset());

  const firstPage = {
    items: [{ id: "g1", name: "سالن صفا", username: "salon-a" }],
    page: 1,
    pageSize: 20,
    totalCount: 25,
    totalPages: 2,
    hasNext: true,
    hasPrevious: false,
  };

  it("loads the public first page before rendering", async () => {
    getPage.mockResolvedValue({ status: "ok", data: firstPage });
    await SearchPage({ searchParams: Promise.resolve({}) });
    expect(getPage).toHaveBeenCalledExactlyOnceWith(1, 20);
  });

  it("returns not-found for a page outside the catalog without issuing a large offset query", async () => {
    getPage.mockResolvedValue({ status: "ok", data: firstPage });
    await expect(SearchPage({ searchParams: Promise.resolve({ page: "3" }) }))
      .rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
    expect(getPage).toHaveBeenCalledExactlyOnceWith(1, 20);
  });

  it("does not fetch the unfiltered catalog for interactive search", async () => {
    await SearchPage({ searchParams: Promise.resolve({ search: "کوتاهی" }) });
    expect(getPage).not.toHaveBeenCalled();
  });

  it("returns an operational error when the public catalog is unavailable", async () => {
    getPage.mockResolvedValue({ status: "error", reason: "TimeoutError" });
    await expect(SearchPage({ searchParams: Promise.resolve({}) }))
      .rejects.toThrow("public salon catalog unavailable");
  });
});

describe("sitemap.xml", () => {
  beforeEach(() => getAll.mockReset());

  it("lists only canonical public URLs: home, search and /s/{username}", async () => {
    getAll.mockResolvedValue([
      { id: "g1", name: "A", username: "salon-a" },
      { id: "g2", name: "B", username: null },
      { id: "g3", name: "C", username: "salon-a" },
      { id: "g4", name: "D", username: "salon-d" },
    ]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual([
      `${SITE_URL}/`, `${SITE_URL}/search`, `${SITE_URL}/business`, `${SITE_URL}/business/features`,
      `${SITE_URL}/business/pricing`, `${SITE_URL}/s/salon-a`, `${SITE_URL}/s/salon-d`,
    ]);
    expect(urls.some((u) => u.includes("/salons/") || u.includes("?"))).toBe(false);
  });

  it("fails regeneration when the API cannot supply a complete sitemap", async () => {
    getAll.mockResolvedValue(null);
    await expect(sitemap()).rejects.toThrow("complete public salon catalog unavailable");
  });

  it("never invents a last-modified date", async () => {
    getAll.mockResolvedValue([{ id: "g1", name: "A", username: "a" }]);
    expect((await sitemap()).every((e) => e.lastModified === undefined)).toBe(true);
  });
});

describe("site metadata", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("blocks crawling, omits the staging sitemap and emits a noindex header", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://preview.example.test");
    vi.stubEnv("SAFFA_DEPLOYMENT_ENV", "staging");
    vi.resetModules();
    const { default: config } = await import("../../next.config");
    const { default: stagingRobots } = await import("./robots");
    const { default: stagingSitemap } = await import("./sitemap");
    expect((await config.headers?.())?.filter((rule) => rule.source === "/:path*")).toEqual([{
      source: "/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }]);
    const redirects = await config.redirects?.();
    expect(redirects?.filter(({ destination }) => !/^\/(?!\/)/.test(destination))).toEqual([]);
    expect(stagingRobots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    await expect(stagingSitemap()).resolves.toEqual([]);
  });

  it("redirects only the known www alias to the configured canonical origin", async () => {
    const redirects = await nextConfig.redirects?.();
    expect(redirects?.filter(({ destination }) => !/^\/(?!\/)/.test(destination))).toEqual([{
      source: "/:path*",
      has: [{ type: "host", value: "www\\.saffa\\.ir" }],
      destination: `${SITE_URL}/:path*`,
      statusCode: 301,
    }]);
  });

  it("accepts a configured origin and rejects relative, credentialed and path-bearing origins", () => {
    expect(resolveSiteOrigin("https://preview.example.test/")).toBe("https://preview.example.test");
    for (const url of ["//example.test", "https://user@example.test", "https://example.test/path", "https://example.test?"]) {
      expect(() => resolveSiteOrigin(url)).toThrow("NEXT_PUBLIC_SITE_URL");
    }
    for (const path of ["//example.test", "/\\example.test", "https://example.test"]) {
      expect(() => absoluteUrl(path)).toThrow("site-relative SEO path");
    }
  });
  it("sets metadataBase, a title template and no inherited canonical", () => {
    expect(String(rootMetadata.metadataBase)).toBe(`${SITE_URL}/`);
    expect(rootMetadata.title).toMatchObject({ template: "%s | صفا" });
    expect(rootMetadata.alternates?.canonical).toBeUndefined();
    expect(rootMetadata.robots).toBeUndefined();
  });

  it("keeps tracking parameters out of the canonical and gives pagination its own canonical", async () => {
    await expect(searchMetadata({ searchParams: Promise.resolve({ utm_source: "test" }) }))
      .resolves.toMatchObject({ alternates: { canonical: "/search" } });
    await expect(searchMetadata({ searchParams: Promise.resolve({ page: "2" }) }))
      .resolves.toMatchObject({ alternates: { canonical: "/search?page=2" } });
  });

  it("excludes interactive search results from indexing", async () => {
    const metadata = await searchMetadata({ searchParams: Promise.resolve({ search: "test" }) });
    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates).toBeUndefined();
  });
});
