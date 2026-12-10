import type { Metadata } from "next";
import type { ISalon, ISalonWorkingHour } from "@/services/domains/salons/types/salon.type";
import type { IBranchService } from "@/services/domains/salons/types/booking-browse.type";
import type { IReview } from "@/services/domains/reviews/types/reviews.type";
import { RouteAddress } from "@/shared/data/routeAddress";
import { pickAddressBranch, hasValidCoordinates } from "@/shared/utils/directions";
import { salonGenderLabel } from "@/shared/utils/genderLabel";
import { salonImageSrc } from "@/shared/utils/salonDisplay";
import { SITE_NAME, SITE_OG_IMAGE, absoluteUrl } from "./site";

/**
 * SEO for the public salon page. Everything here is derived from the API response the page
 * itself renders — no invented text, price, rating or review.
 */

/** The one indexable address of a salon: `/s/{username}`; the Guid route only as a fallback. */
export function salonCanonicalPath(salon: Pick<ISalon, "id" | "username">): string {
  return RouteAddress.SALONS.PAGE(salon);
}

function collapse(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** «سعادت‌آباد، تهران» from the branch the page shows the address of. */
export function salonAreaLabel(salon: ISalon): string | null {
  const branch = pickAddressBranch(salon.branches) ?? salon.branches?.[0];
  if (!branch) return null;
  const parts = [collapse(branch.districtName), collapse(branch.city)].filter(Boolean);
  return parts.length ? Array.from(new Set(parts)).join("، ") : null;
}

function salonServiceNames(salon: ISalon, services?: IBranchService[] | null): string[] {
  const names = (services?.length ? services.map((s) => s.name) : (salon.services ?? []).map((s) => s.name))
    .map(collapse)
    .filter(Boolean);
  return Array.from(new Set(names));
}

export function buildSalonTitle(salon: ISalon): string {
  const area = salonAreaLabel(salon);
  return `${collapse(salon.name)}${area ? ` در ${area}` : ""} | رزرو آنلاین نوبت`;
}

export function buildSalonDescription(salon: ISalon, services?: IBranchService[] | null): string {
  const name = collapse(salon.name);
  const area = salonAreaLabel(salon);
  const audience = salonGenderLabel(salon.branches?.[0]?.genderType ?? null);
  const parts = [`رزرو آنلاین نوبت در ${name}${area ? `، ${area}` : ""}${audience ? ` (ویژه‌ی ${audience})` : ""}.`];
  const names = salonServiceNames(salon, services).slice(0, 5);
  if (names.length) parts.push(`خدمات: ${names.join("، ")}.`);
  const own = collapse(salon.description);
  if (own) parts.push(own);
  return truncate(parts.join(" "), 160);
}

function salonImages(salon: ISalon): string[] {
  const urls = [
    salon.coverImageUrl,
    salon.bannerImageUrl,
    salon.imageUrl,
    ...(salon.gallery ?? []).map((g) => (typeof g === "string" ? g : (g.imageUrl ?? g.url))),
  ]
    .map((u) => salonImageSrc(u, ""))
    .filter(Boolean);
  return Array.from(new Set(urls)).slice(0, 6);
}

export function buildSalonMetadata(salon: ISalon, services?: IBranchService[] | null): Metadata {
  const title = buildSalonTitle(salon);
  const description = buildSalonDescription(salon, services);
  const canonical = salonCanonicalPath(salon);
  const image = salonImages(salon)[0];
  const ogTitle = `${title} | ${SITE_NAME}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: ogTitle,
      description,
      // A page's openGraph replaces the layout's whole object, so a salon without photos keeps the site image.
      images: [image ? { url: image, alt: collapse(salon.name) } : SITE_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [image ? image : SITE_OG_IMAGE],
    },
  };
}

const SCHEMA_DAY_BY_LABEL: Record<string, string> = {
  شنبه: "Saturday",
  یکشنبه: "Sunday",
  دوشنبه: "Monday",
  سهشنبه: "Tuesday",
  چهارشنبه: "Wednesday",
  پنجشنبه: "Thursday",
  جمعه: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
};

function schemaDay(label: string): string | undefined {
  return SCHEMA_DAY_BY_LABEL[label.replace(/[‌\s]/g, "").toLowerCase()];
}

/** «09:00:00» / «9:00» → «09:00»; anything else → undefined (never guessed). */
function hhmm(value: string | null | undefined): string | undefined {
  const m = /^(\d{1,2}):(\d{2})/.exec(value?.trim() ?? "");
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59) return undefined;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

export function buildOpeningHours(hours: ISalonWorkingHour[] | null | undefined) {
  return (hours ?? []).flatMap((h) => {
    if (h.isOff) return [];
    const day = schemaDay(h.dayName ?? "");
    const opens = hhmm(h.start);
    const closes = hhmm(h.end);
    if (!day || !opens || !closes) return [];
    return [{ "@type": "OpeningHoursSpecification", dayOfWeek: day, opens, closes }];
  });
}

/** Instagram handle → profile URL; anything that isn't a plain handle is dropped. */
function instagramUrl(handle: string | null | undefined): string | undefined {
  const h = handle?.trim().replace(/^@/, "");
  return h && /^[A-Za-z0-9._]{1,30}$/.test(h) ? `https://www.instagram.com/${h}/` : undefined;
}

function httpUrl(value: string | null | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/** The approved reviews the page itself lists (same items, same text), at most 5. */
function reviewsJsonLd(reviews: IReview[] | null | undefined) {
  return (reviews ?? [])
    .filter((r) => Number.isFinite(r.rating) && r.rating >= 1 && r.rating <= 5)
    .slice(0, 5)
    .map((r) => ({
      "@type": "Review",
      // The public list only carries a first name, or nothing («کاربر صفا» on the page).
      author: { "@type": "Person", name: collapse(r.customerName) || "کاربر صفا" },
      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
      ...(collapse(r.comment) ? { reviewBody: collapse(r.comment) } : {}),
      ...(r.createdAt && /^\d{4}-\d{2}-\d{2}/.test(r.createdAt) ? { datePublished: r.createdAt.slice(0, 10) } : {}),
    }));
}

export function buildSalonJsonLd(salon: ISalon, services?: IBranchService[] | null, reviews?: IReview[] | null) {
  const url = absoluteUrl(salonCanonicalPath(salon));
  const branch = pickAddressBranch(salon.branches) ?? salon.branches?.[0];
  const images = salonImages(salon);
  const logo = salonImageSrc(salon.imageUrl, "");
  const description = collapse(salon.description);
  const sameAs = [instagramUrl(salon.instagramHandle), httpUrl(salon.websiteUrl)].filter(Boolean);
  const openingHours = buildOpeningHours(salon.workingHours);
  const offers = (services ?? []).flatMap<Record<string, unknown>>((service) => {
    if (!service.name || service.priceEstimate?.from != null || service.requiresConsultationForOnlineBooking
      || service.isOnlineBookable === false) return [];
    const itemOffered = { "@type": "Service", name: collapse(service.name) };
    const bounds = service.optionRange;
    if (bounds) {
      const lowPrice = bounds.minimumPrice * 10;
      const highPrice = bounds.maximumPrice * 10;
      if (!Number.isSafeInteger(lowPrice) || !Number.isSafeInteger(highPrice) || lowPrice <= 0 || highPrice < lowPrice) return [];
      return lowPrice === highPrice
        ? [{ "@type": "Offer", itemOffered, price: lowPrice, priceCurrency: "IRR" }]
        : [{ "@type": "AggregateOffer", itemOffered, lowPrice, highPrice, priceCurrency: "IRR" }];
    }
    const price = Math.round(service.price * 10);
    if (service.options?.length || !Number.isSafeInteger(price) || price <= 0) return [];
    return [{ "@type": "Offer", itemOffered, price, priceCurrency: "IRR" }];
  });
  const hasRating = salon.rating != null && salon.rating >= 1 && salon.rating <= 5
    && Number.isInteger(salon.reviewCount) && (salon.reviewCount ?? 0) > 0;
  const review = hasRating ? reviewsJsonLd(reviews) : [];

  const address =
    branch && (branch.address?.trim() || branch.city?.trim())
      ? {
          "@type": "PostalAddress",
          ...(branch.address?.trim() ? { streetAddress: collapse(branch.address) } : {}),
          ...(branch.city?.trim() ? { addressLocality: collapse(branch.city) } : {}),
          addressCountry: "IR",
        }
      : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    "@id": `${url}#salon`,
    name: collapse(salon.name),
    url,
    ...(description ? { description } : {}),
    ...(images.length ? { image: images } : {}),
    ...(logo ? { logo } : {}),
    ...(address ? { address } : {}),
    ...(branch && hasValidCoordinates(branch.latitude, branch.longitude)
      ? { geo: { "@type": "GeoCoordinates", latitude: branch.latitude, longitude: branch.longitude } }
      : {}),
    ...(openingHours.length ? { openingHoursSpecification: openingHours } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(hasRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Math.round((salon.rating as number) * 10) / 10,
            reviewCount: salon.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    ...(review.length ? { review } : {}),
    ...(offers.length
      ? { hasOfferCatalog: { "@type": "OfferCatalog", name: "خدمات", itemListElement: offers } }
      : {}),
  };
}
