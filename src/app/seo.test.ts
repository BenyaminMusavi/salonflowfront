import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ISalonCard } from "@/services/domains/salons/types/salons.type";

const getAll = vi.fn<() => Promise<ISalonCard[] | null>>();
vi.mock("@/services/domains/salons/server/publicSalonData", () => ({
  getAllApprovedSalonsForSitemap: () => getAll(),
}));
// next/font is a build-time transform; outside Next it is just a class name.
vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-ravi" }) }));
vi.mock("@/shared/styles/globals.css", () => ({}));

import robots from "./robots";
import sitemap from "./sitemap";
import { metadata as rootMetadata } from "./layout";
import { metadata as searchMetadata } from "./(pages)/(main-pages)/search/page";
import { SITE_URL } from "@/shared/seo/site";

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
    expect(urls).toEqual([`${SITE_URL}/`, `${SITE_URL}/search`, `${SITE_URL}/s/salon-a`, `${SITE_URL}/s/salon-d`]);
    expect(urls.some((u) => u.includes("/salons/") || u.includes("?"))).toBe(false);
  });

  it("keeps the static pages when the API cannot be read", async () => {
    getAll.mockResolvedValue(null);
    expect((await sitemap()).map((e) => e.url)).toEqual([`${SITE_URL}/`, `${SITE_URL}/search`]);
  });

  it("never invents a last-modified date", async () => {
    getAll.mockResolvedValue([{ id: "g1", name: "A", username: "a" }]);
    expect((await sitemap()).every((e) => e.lastModified === undefined)).toBe(true);
  });
});

describe("site metadata", () => {
  it("sets metadataBase, a title template and no inherited canonical", () => {
    expect(String(rootMetadata.metadataBase)).toBe(`${SITE_URL}/`);
    expect(rootMetadata.title).toMatchObject({ template: "%s | صفا" });
    expect(rootMetadata.alternates?.canonical).toBeUndefined();
    expect(rootMetadata.robots).toBeUndefined();
  });

  it("folds every filtered search URL into /search", () => {
    expect(searchMetadata.alternates?.canonical).toBe("/search");
    expect(searchMetadata.robots).toBeUndefined();
  });
});
