import type { NextConfig } from "next";
import { searchIndexingEnabled, siteOrigin } from "./src/shared/seo/siteConfig";
import { SALON_PANEL_ALIASES } from "./src/shared/utils/salonPanelRoute";

/**
 * Derived from NEXT_PUBLIC_API_DOMAIN rather than hardcoded: no production API host is
 * decided yet (BACKEND_UPDATE_REPORT.md §5), so a fixed hostname here would work today
 * and silently break on the next environment. A wide-open "**" hostname was the previous
 * default — Next's image optimizer fetches server-side, so an unrestricted remote pattern
 * lets the app be told to proxy-fetch an arbitrary attacker-supplied URL.
 *
 * If uploaded media (salon cover/profile/gallery) is ever served from a separate storage
 * host (e.g. a CDN or blob storage domain distinct from the API), add that hostname here
 * too once it's known.
 */
function resolveApiHostname(): string | null {
  const raw = process.env.NEXT_PUBLIC_API_DOMAIN;
  if (!raw) return null;
  try {
    return new URL(raw).hostname;
  } catch {
    return null;
  }
}

const apiHostname = resolveApiHostname();

const nextConfig: NextConfig = {
  async headers() {
    return [
      ...(!searchIndexingEnabled ? [{
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      }] : []),
      {
        source: "/saffa-sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: "default-src 'none'; connect-src 'self'" },
        ],
      },
      {
        source: "/saffa-offline.html",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      ...(searchIndexingEnabled ? [{
        source: "/:path*",
        has: [{ type: "host" as const, value: "www\\.saffa\\.ir" }],
        destination: `${siteOrigin}/:path*`,
        statusCode: 301,
      }] : []),
      ...Array.from(SALON_PANEL_ALIASES, ([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },
  /**
   * Cached (ISR) pages are sent with `s-maxage={revalidate}, stale-while-revalidate={expireTime - revalidate}`.
   * The default expireTime is one year, which let the CDN (ArvanCloud) keep serving a stale page
   * for that long. One hour caps how old a public page (salon prices / hours) can ever be.
   */
  expireTime: 3600,
  // No `htmlLimitedBots` override: the salon / home pages are ISR, rendered completely before they
  // are sent, so title / canonical / robots already sit in <head> for every client (verified).
  images: {
    remotePatterns: apiHostname
      ? [
          { protocol: "https", hostname: apiHostname },
          { protocol: "http", hostname: apiHostname },
        ]
      : [],
  },
};

export default nextConfig;
