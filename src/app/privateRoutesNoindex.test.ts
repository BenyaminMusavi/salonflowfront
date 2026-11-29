import { describe, expect, it, vi } from "vitest";
import type { Metadata } from "next";

// The shells are client components with their own stores; only the exported metadata matters here.
vi.mock("./(pages)/(private-routes)/PrivateRoutesShell", () => ({ default: () => null }));
vi.mock("./(pages)/auth/AuthLayoutShell", () => ({ default: () => null }));
vi.mock("./(pages)/(admin-routes)/admin/AdminLayoutClient", () => ({ default: () => null }));

const layouts: Record<string, () => Promise<{ metadata: Metadata }>> = {
  "/dashboard, /onboarding": () => import("./(pages)/(private-routes)/layout"),
  "/admin": () => import("./(pages)/(admin-routes)/admin/layout"),
  "/auth/*": () => import("./(pages)/auth/layout"),
  "/profile/*": () => import("./(pages)/(main-pages)/profile/layout"),
  "/reservation/*": () => import("./(pages)/(main-pages)/reservation/layout"),
  "/wallet": () => import("./(pages)/(main-pages)/wallet/layout"),
  "/notifications": () => import("./(pages)/(main-pages)/notifications/layout"),
  "/favorites": () => import("./(pages)/(main-pages)/favorites/layout"),
  "/subscriptions": () => import("./(pages)/(main-pages)/subscriptions/layout"),
  "/salons/[id]/book": () => import("./(pages)/(main-pages)/salons/[id]/book/layout"),
};

describe("private pages are never indexed", () => {
  for (const [route, load] of Object.entries(layouts)) {
    it(route, async () => {
      const { metadata } = await load();
      expect(metadata.robots).toEqual({ index: false, follow: false });
    });
  }
});
