import type { MetadataRoute } from "next";
import { SITE_URL } from "@/shared/seo/site";

/**
 * Crawl policy. Signed-in areas with no public entry point are not crawled at all. Other private
 * pages (sign-in, profile, bookings, …) stay crawlable on purpose: they carry `noindex`, and a
 * crawler has to fetch a page to see that — blocking them here could leave linked URLs indexed.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/admin", "/onboarding", "/*?*debug="],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
