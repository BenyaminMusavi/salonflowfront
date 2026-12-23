import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ISalon } from "@/services/domains/salons/types/salon.type";

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/s/rozhan-beauty",
  useSearchParams: () => new URLSearchParams(),
}));
const branchServices = vi.fn();
const branchProducts = vi.fn();
const reviews = vi.fn();
vi.mock("@/services/domains/salons/server/publicSalonData", () => ({
  getPublicBranchServices: (id: string) => branchServices(id),
  getPublicBranchProducts: (id: string) => branchProducts(id),
  getPublicSalonReviews: (salonId: number, pageSize: number) => reviews(salonId, pageSize),
}));

import { loadSalonPageData, salonPageMetadata, SalonPageContent } from "./salonPageServer";

const salon: ISalon = {
  id: "02cad651-8dcf-485c-86a0-d24ec67cef01",
  salonId: 7,
  name: "سالن رژان",
  username: "rozhan-beauty",
  description: "سالن تخصصی رنگ و کراتین مو.",
  rating: null,
  reviewCount: 0,
  branches: [
    { publicId: "b-1", branchId: 1, name: "اصلی", city: "تهران", address: "بلوار دریا", genderType: 2, isActive: true },
  ],
  services: [{ name: "کراتینه مو", offeringPublicId: "o-1" }],
  workingHours: [{ dayName: "شنبه", start: "09:00", end: "20:00", isOff: false }],
};

describe("loadSalonPageData", () => {
  it("answers a missing salon with notFound() (HTTP 404 + noindex)", async () => {
    await expect(loadSalonPageData({ status: "not-found" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("fails loudly (5xx) on an API outage instead of a 404 that would drop the page", async () => {
    await expect(loadSalonPageData({ status: "error", reason: "http-503" })).rejects.toThrow(/API unavailable/);
  });

  it("reads the default branch's priced list", async () => {
    branchServices.mockResolvedValue({
      status: "ok",
      data: [{ offeringPublicId: "o-1", servicePublicId: "s", name: "کراتینه مو", durationMinutes: 120, price: 1_500_000, requiresDeposit: false }],
    });
    branchProducts.mockResolvedValue({
      status: "ok",
      data: { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0, hasNext: false, hasPrevious: false },
    });
    const data = await loadSalonPageData({ status: "ok", data: salon });
    expect(branchServices).toHaveBeenCalledWith("b-1");
    expect(data.services).toHaveLength(1);
  });

  it("a missing salon's metadata is noindex", async () => {
    await expect(salonPageMetadata({ status: "not-found" })).resolves.toMatchObject({
      robots: { index: false, follow: false },
    });
  });
});

describe("server-rendered salon page", () => {
  it("has the salon's content, real prices, approved reviews and JSON-LD in the initial HTML", async () => {
    reviews.mockResolvedValue({
      status: "ok",
      data: { items: [{ id: 1, rating: 5, comment: "کارشان عالی بود", customerName: "سارا", moderationStatus: 2 }], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasNext: false, hasPrevious: false },
    });
    branchServices.mockResolvedValue({
      status: "ok",
      data: [{ offeringPublicId: "o-1", servicePublicId: "s", name: "کراتینه مو", durationMinutes: 120, price: 1_500_000, requiresDeposit: false }],
    });
    branchProducts.mockResolvedValue({
      status: "ok",
      data: { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0, hasNext: false, hasPrevious: false },
    });
    const data = await loadSalonPageData({ status: "ok", data: salon });
    const html = renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <SalonPageContent data={data} source={{ username: "rozhan-beauty" }} />
      </QueryClientProvider>
    );
    expect(html).toMatch(/<h1[^>]*>سالن رژان<\/h1>/);
    expect(html).toContain("سالن تخصصی رنگ و کراتین مو.");
    expect(html).toContain("کراتینه مو");
    expect(html).toContain("1,500,000");
    expect(html).toContain("بلوار دریا");
    expect(html).toContain('type="application/ld+json"');
    // The page itself is not a loading placeholder (reviews still load in the browser).
    expect(html).not.toContain("در حال بارگذاری…<");
    // Whole week in the HTML even while the list is collapsed.
    expect(html).toContain("09:00 – 20:00");
    expect(reviews).toHaveBeenCalledWith(7, 10);
    expect(html).toContain("کارشان عالی بود");
    expect(html).toContain("سارا");
    expect(html).not.toContain("در حال بارگذاری نظرات");
  });
});
