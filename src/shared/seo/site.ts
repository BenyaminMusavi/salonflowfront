import type { Metadata } from "next";
import { siteOrigin } from "./siteConfig";

/**
 * Public origin of the site (canonical URLs, sitemap, Open Graph, JSON-LD). Set
 * `NEXT_PUBLIC_SITE_URL` on a staging host so its pages never point canonicals at production.
 */
export const SITE_URL = siteOrigin;

export const SITE_NAME = "صفا";
export const SITE_NAME_LATIN = "Saffa";
export const SITE_TAGLINE = "رزرو آنلاین نوبت سالن‌های زیبایی و پیرایش";
export const SITE_DESCRIPTION =
  "رزرو آنلاین نوبت در سالن‌های زیبایی و پیرایش، بدون صف و بدون تماس تلفنی. قیمت و مدت هر خدمت، ساعت کاری و آدرس سالن را ببینید و نوبت بگیرید.";

/** Square brand logo (Organization logo in JSON-LD). */
export const SITE_LOGO_PATH = "/icons/icon-512.png";

/** Site-wide 1200×630 share image (built by `scripts/generate-og-image.mjs`). */
export const SITE_OG_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "صفا — رزرو آنلاین نوبت سالن‌های زیبایی و پیرایش",
} as const;

/** Private / per-user / transactional pages: never indexed, links not followed. */
export const NOINDEX_ROBOTS: Metadata["robots"] = { index: false, follow: false };

/** Pages worth crawling through but not worth a search result of their own (filtered search, …). */
export const NOINDEX_FOLLOW_ROBOTS: Metadata["robots"] = { index: false, follow: true };

export function absoluteUrl(path: string): string {
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u001f]/.test(path)) {
    throw new Error("Expected a site-relative SEO path");
  }
  return new URL(path, SITE_URL).href;
}

/** Metadata for a page that must never be indexed (title still shows in the tab). */
export function privatePageMetadata(title?: string): Metadata {
  return { ...(title ? { title } : {}), robots: NOINDEX_ROBOTS };
}

/**
 * JSON-LD payload safe to put inside `<script type="application/ld+json">`: `<` is escaped so a
 * salon name or description containing `</script>` can't break out of the tag.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c");
}
