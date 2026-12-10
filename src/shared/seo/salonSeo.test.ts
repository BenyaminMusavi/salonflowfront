import { describe, expect, it } from "vitest";
import type { ISalon } from "@/services/domains/salons/types/salon.type";
import type { IBranchService } from "@/services/domains/salons/types/booking-browse.type";
import {
  buildOpeningHours,
  buildSalonDescription,
  buildSalonJsonLd,
  buildSalonMetadata,
  buildSalonTitle,
  salonCanonicalPath,
} from "./salonSeo";
import { serializeJsonLd, SITE_URL } from "./site";

const salon: ISalon = {
  id: "02cad651-8dcf-485c-86a0-d24ec67cef01",
  salonId: 7,
  name: "  سالن   رژان ",
  username: "rozhan-beauty",
  description: "سالن تخصصی رنگ و کراتین مو.",
  instagramHandle: "@rozhan.beauty",
  rating: null,
  reviewCount: 0,
  branches: [
    {
      publicId: "b-1",
      branchId: 1,
      name: "شعبه اصلی",
      city: "تهران",
      districtName: "سعادت‌آباد",
      address: "تهران، بلوار دریا، پلاک ۱۰",
      phone: "02122223333",
      latitude: 35.78,
      longitude: 51.37,
      genderType: 2,
      isActive: true,
    },
  ],
  services: [{ name: "کراتینه مو", offeringPublicId: "o-1" }],
  workingHours: [
    { dayName: "شنبه", start: "09:00:00", end: "20:00:00", isOff: false },
    { dayName: "سه‌شنبه", start: "10:00", end: "18:30", isOff: false },
    { dayName: "جمعه", start: null, end: null, isOff: true },
  ],
};

const services: IBranchService[] = [
  { offeringPublicId: "o-1", servicePublicId: "s-1", name: "کراتینه مو", durationMinutes: 120, price: 1_500_000, requiresDeposit: false },
  { offeringPublicId: "o-2", servicePublicId: "s-2", name: "رنگ مو", durationMinutes: 90, price: 0, requiresDeposit: false },
];

describe("salonCanonicalPath", () => {
  it("is the username URL, the Guid route only without a username", () => {
    expect(salonCanonicalPath(salon)).toBe("/s/rozhan-beauty");
    expect(salonCanonicalPath({ ...salon, username: null })).toBe(`/salons/${salon.id}`);
  });
});

describe("title / description", () => {
  it("names the salon and its real area", () => {
    expect(buildSalonTitle(salon)).toBe("سالن رژان در سعادت‌آباد، تهران | رزرو آنلاین نوبت");
  });

  it("is built only from API data and stays within 160 chars", () => {
    const d = buildSalonDescription(salon, services);
    expect(d).toContain("رزرو آنلاین نوبت در سالن رژان، سعادت‌آباد، تهران (ویژه‌ی بانوان).");
    expect(d).toContain("خدمات: کراتینه مو، رنگ مو.");
    expect(d).toContain("سالن تخصصی رنگ و کراتین مو.");
    expect(d.length).toBeLessThanOrEqual(160);
    const long = buildSalonDescription({ ...salon, description: "متن ".repeat(200) }, services);
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long.endsWith("…")).toBe(true);
  });

  it("metadata carries the canonical and Open Graph URL", () => {
    const m = buildSalonMetadata(salon, services);
    expect(m.alternates?.canonical).toBe("/s/rozhan-beauty");
    expect(m.openGraph).toMatchObject({ url: "/s/rozhan-beauty" });
  });

  it("keeps the site's 1200×630 share image for a salon without photos", () => {
    const bare = { ...salon, coverImageUrl: null, bannerImageUrl: null, imageUrl: null, gallery: [] } as ISalon;
    const m = buildSalonMetadata(bare, services);
    expect(m.openGraph?.images).toEqual([expect.objectContaining({ url: "/og-image.png", width: 1200, height: 630 })]);
    expect(m.twitter).toMatchObject({ card: "summary_large_image" });
  });
});

describe("buildOpeningHours", () => {
  it("maps Persian day names, skips days off, never guesses times", () => {
    expect(buildOpeningHours(salon.workingHours)).toEqual([
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "20:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Tuesday", opens: "10:00", closes: "18:30" },
    ]);
    expect(buildOpeningHours([{ dayName: "؟", start: "9", end: "x", isOff: false }])).toEqual([]);
  });
});

describe("buildSalonJsonLd", () => {
  it("publishes the displayed range from eligible options in rial", () => {
    const data = buildSalonJsonLd(salon, [{
      ...services[0],
      optionRange: { minimumPrice: 200_000, maximumPrice: 800_000, minimumDurationMinutes: 15, maximumDurationMinutes: 120 },
    }]);
    expect(data.hasOfferCatalog?.itemListElement).toEqual([
      { "@type": "AggregateOffer", itemOffered: { "@type": "Service", name: "کراتینه مو" },
        lowPrice: 2_000_000, highPrice: 8_000_000, priceCurrency: "IRR" },
    ]);
  });

  it("excludes estimated bookings even if they also carry an option range or a base price", () => {
    const data = buildSalonJsonLd(salon, [{
      ...services[0], isOnlineBookable: true, depositAmount: 50_000,
      priceEstimate: { from: 100_000, to: 900_000, allowsDirectBooking: true },
      optionRange: { minimumPrice: 200_000, maximumPrice: 800_000, minimumDurationMinutes: 15, maximumDurationMinutes: 120 },
    }, { ...services[1], price: 300_000 }]);
    expect(data.hasOfferCatalog?.itemListElement).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain(services[0].name);
  });

  it("omits offers that require consultation or have online booking disabled", () => {
    const priced = services[0];
    const data = buildSalonJsonLd(salon, [
      { ...priced, requiresConsultationForOnlineBooking: true },
      { ...priced, isOnlineBookable: false },
    ]);
    expect(data).not.toHaveProperty("hasOfferCatalog");
  });

  it("describes what the page shows: address, geo, priced services in IRR", () => {
    const ld = buildSalonJsonLd(salon, services);
    expect(ld["@type"]).toBe("BeautySalon");
    expect(ld.url).toBe(`${SITE_URL}/s/rozhan-beauty`);
    expect(ld.name).toBe("سالن رژان");
    expect(ld.address).toMatchObject({ addressLocality: "تهران", addressCountry: "IR" });
    expect(ld.geo).toMatchObject({ latitude: 35.78, longitude: 51.37 });
    expect(ld).not.toHaveProperty("telephone");
    expect(ld.sameAs).toEqual(["https://www.instagram.com/rozhan.beauty/"]);
    // 1,500,000 Toman = 15,000,000 IRR; a zero price is not published.
    expect(ld.hasOfferCatalog?.itemListElement).toEqual([
      { "@type": "Offer", itemOffered: { "@type": "Service", name: "کراتینه مو" }, price: 15_000_000, priceCurrency: "IRR" },
    ]);
  });

  it("never adds a rating without approved reviews", () => {
    expect(buildSalonJsonLd(salon, services)).not.toHaveProperty("aggregateRating");
    expect(buildSalonJsonLd({ ...salon, rating: 4.5, reviewCount: 0 })).not.toHaveProperty("aggregateRating");
    expect(buildSalonJsonLd({ ...salon, rating: 4.46, reviewCount: 3 }).aggregateRating).toMatchObject({
      ratingValue: 4.5,
      reviewCount: 3,
    });
  });

  it("lists the approved reviews the page shows, only when the salon has a rating", () => {
    const list = [
      { id: 1, rating: 5, comment: " عالی ", customerName: "سارا", moderationStatus: 2, createdAt: "2026-10-01T10:00:00Z" },
      { id: 2, rating: 4, comment: null, customerName: null, moderationStatus: 2 },
    ];
    expect(buildSalonJsonLd(salon, services, list)).not.toHaveProperty("review");
    const ld = buildSalonJsonLd({ ...salon, rating: 4.5, reviewCount: 2 }, services, list);
    expect(ld.review).toEqual([
      { "@type": "Review", author: { "@type": "Person", name: "سارا" }, reviewRating: { "@type": "Rating", ratingValue: 5, bestRating: 5, worstRating: 1 }, reviewBody: "عالی", datePublished: "2026-10-01" },
      { "@type": "Review", author: { "@type": "Person", name: "کاربر صفا" }, reviewRating: { "@type": "Rating", ratingValue: 4, bestRating: 5, worstRating: 1 } },
    ]);
  });

  it("keeps the salon type independent of the audience and omits missing fields", () => {
    const ld = buildSalonJsonLd({
      ...salon,
      instagramHandle: null,
      workingHours: [],
      branches: [{ ...salon.branches![0], genderType: 1, latitude: null, longitude: null, phone: null }],
    });
    expect(ld["@type"]).toBe("BeautySalon");
    expect(ld).not.toHaveProperty("geo");
    expect(ld).not.toHaveProperty("telephone");
    expect(ld).not.toHaveProperty("openingHoursSpecification");
    expect(ld).not.toHaveProperty("hasOfferCatalog");
  });
});

describe("serializeJsonLd", () => {
  it("cannot close the script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });
});
