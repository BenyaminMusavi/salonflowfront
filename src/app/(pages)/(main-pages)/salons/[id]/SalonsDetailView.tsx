"use client";

import { useEffect, useState } from "react";
import { reportFunnelEvent } from "@/shared/seo/telemetry";
import Link from "next/link";
import { WarningCircleIcon } from "@phosphor-icons/react";
import SalonsDetailHero from "./components/salons-details-hero/SalonsDetailHero";
import SalonsDetailIdentity from "./components/salons-details-identity/SalonsDetailIdentity";
import SalonsDetailTrustRow from "./components/salons-details-trust-row/SalonsDetailTrustRow";
import SalonsDetailDescription from "./components/salons-details-description/SalonsDetailDescription";
import SalonsDetailSocialStrip from "./components/salons-details-social-strip/SalonsDetailSocialStrip";
import SalonsDetailServices from "./components/salons-details-services/SalonsDetailServices";
import SalonsDetailProducts from "./components/salons-details-products/SalonsDetailProducts";
import SalonsDetailHours from "./components/salons-details-hours/SalonsDetailHours";
import SalonsDetailAmenities from "./components/salons-details-amenities/SalonsDetailAmenities";
import SalonsDetailBranchPicker from "./components/salons-details-branch-picker/SalonsDetailBranchPicker";
import SalonsDetailStickyCta from "./components/salons-details-sticky-cta/SalonsDetailStickyCta";
import SalonReviewsSection from "./components/salon-reviews-section/SalonReviewsSection";
import ReportSalonSheet from "./components/report-salon-sheet/ReportSalonSheet";
import SalonsDetailDirectionsSheet from "./components/salons-details-directions/SalonsDetailDirectionsSheet";
import TopNavigation from "@/shared/components/composites/layout/top-navigation/TopNavigation";
import { useQuerySalonById } from "@/services/domains/salons/hooks/useQuerySalonById";
import { useQuerySalonByUsername } from "@/services/domains/salons/hooks/useQuerySalonByUsername";
import { useQueryBranchProducts } from "@/services/domains/salons/hooks/useQueryBranchProducts";
import { cn } from "@/shared/utils/className";
import { useToggleFavorite } from "@/services/domains/favorites/hooks/useToggleFavorite";
import { getOpenStatusLabel } from "./utils/workingHours";
import { RouteAddress } from "@/shared/data/routeAddress";
import { formatBranchLocation, hasValidCoordinates, pickAddressBranch } from "@/shared/utils/directions";
import { useHydrated } from "@/shared/hooks/useHydrated";
import type { ISalon } from "@/services/domains/salons/types/salon.type";
import type { IBranchService } from "@/services/domains/salons/types/booking-browse.type";
import type { IPublicSalonProduct } from "@/services/domains/salon-products/types/salon-products.type";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { IReview } from "@/services/domains/reviews/types/reviews.type";

/** `/salons/{id}` loads by Guid; the public share link `/s/{username}` loads by username. */
export type SalonDetailSource = { id: string } | { username: string };

interface SalonsDetailViewProps {
  source: SalonDetailSource;
  /** Server-read public salon (SSR): shown at once and kept until the client copy arrives. */
  initialSalon?: ISalon;
  /** Server-read priced list of the default branch. */
  initialBranchServices?: { branchPublicId: string; items: IBranchService[] };
  /** Server-read first page of the default branch's products. */
  initialBranchProducts?: { branchPublicId: string; page: TPagedResult<IPublicSalonProduct> };
  /** Server-read first page of approved reviews. */
  initialReviews?: TPagedResult<IReview>;
}

export default function SalonsDetailView({ source, initialSalon, initialBranchServices, initialBranchProducts, initialReviews }: SalonsDetailViewProps) {
  const requestedUsername = "username" in source ? source.username : undefined;
  const [reportOpen, setReportOpen] = useState(false);
  const [directionsOpen, setDirectionsOpen] = useState(false);
  // One branch for the whole page: «خدمات» prices and «امکانات و رفاه» always show the same branch (default: first active).
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [tab, setTab] = useState<"services" | "products" | "reviews">("services");

  const byId = useQuerySalonById("id" in source ? source.id : undefined);
  const byUsername = useQuerySalonByUsername(requestedUsername);
  const { data, isLoading, isError, error } = requestedUsername ? byUsername : byId;
  // Not put into the query cache on purpose: the client QueryClient is a module singleton that is
  // shared between requests on the server, so seeding it could serve one render's data to another.
  const salon = data?.data ?? initialSalon;
  useEffect(() => {
    if (initialSalon) reportFunnelEvent("salon_view", initialSalon.id);
  }, [initialSalon]);
  // Clock-dependent label ("open until 21:00"): the cached server HTML may be minutes old.
  const hydrated = useHydrated();
  // API calls (favorites, booking) always use the Guid, even on the username route.
  const salonPublicId = "id" in source ? source.id : salon?.id;
  const previewBranchId =
    selectedBranchId
    ?? (salon?.branches ?? []).find((b) => b.publicId && b.isActive !== false)?.publicId
    ?? (salon?.branches ?? []).find((b) => b.publicId)?.publicId
    ?? null;
  const productsPreview = useQueryBranchProducts(
    previewBranchId,
    { page: 1, pageSize: 1 },
    Boolean(salon)
  );
  const previewFallback =
    initialBranchProducts && initialBranchProducts.branchPublicId === previewBranchId
      ? initialBranchProducts.page
      : undefined;
  const productCount = productsPreview.data?.data?.totalCount ?? previewFallback?.totalCount ?? 0;
  const showProductsTab = productCount > 0 || tab === "products";

  const numericSalonId = salon?.salonId;
  const { isFavorite, canToggle, isPending, toggle } =
    useToggleFavorite(salonPublicId);

  if (isLoading && !salon) {
    return (
      <div className="-mt-20 flex flex-col pb-32">
        <TopNavigation fallbackHref={RouteAddress.SEARCH.BASE} variant="overlay" />
        <div className="flex h-[40vh] items-center justify-center text-sm text-foreground-muted">
          در حال بارگذاری…
        </div>
      </div>
    );
  }

  if (!salon) {
    const notFound =
      !isError || (error as { response?: { status?: number } })?.response?.status === 404;
    return (
      <div className="-mt-20 flex flex-col pb-32">
        <TopNavigation fallbackHref={RouteAddress.SEARCH.BASE} variant="overlay" />
        <div className="flex h-[40vh] flex-col items-center justify-center gap-3 px-safe-area text-center">
          <p className="text-sm text-error">
            {notFound
              ? "سالن پیدا نشد."
              : "دریافت اطلاعات سالن ناموفق بود. لطفاً دوباره تلاش کنید."}
          </p>
          <Link
            href={RouteAddress.SEARCH.BASE}
            className="text-sm font-bold text-primary"
          >
            جستجوی سالن‌ها
          </Link>
        </div>
      </div>
    );
  }

  const activeBranches = (salon.branches ?? []).filter((b) => b.publicId && b.isActive !== false);
  const selectedBranch = activeBranches.find((b) => b.publicId === selectedBranchId) ?? activeBranches[0] ?? null;
  const addressBranch = selectedBranch ?? pickAddressBranch(salon.branches);
  const location = formatBranchLocation(addressBranch);
  const openStatus = hydrated ? getOpenStatusLabel(salon.workingHours) : null;
  const mapBranch = addressBranch && hasValidCoordinates(addressBranch.latitude, addressBranch.longitude) ? addressBranch : undefined;
  const directionsTarget = {
    latitude: mapBranch?.latitude,
    longitude: mapBranch?.longitude,
    label: salon.name,
    address: location,
  };

  return (
    <div className="-mt-20 flex flex-col pb-32">
      <TopNavigation fallbackHref={RouteAddress.SEARCH.BASE} variant="overlay" />
      <SalonsDetailHero salon={salon} />
      <div className="mt-5 flex flex-col">
        {initialSalon && (
          <nav aria-label="مسیر صفحه" className="mb-3 px-safe-area text-xs text-foreground-muted">
            <ol className="flex flex-wrap items-center gap-2">
              <li><Link href={RouteAddress.HOME.BASE}>خانه</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href={RouteAddress.SEARCH.BASE}>سالن‌ها</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{salon.name}</li>
            </ol>
          </nav>
        )}
        <SalonsDetailIdentity
          name={salon.name}
          username={salon.username}
          logoUrl={salon.imageUrl}
          rating={salon.rating}
          reviewCount={salon.reviewCount}
          isFavorite={isFavorite}
          canFavorite={canToggle}
          favoritePending={isPending}
          onToggleFavorite={toggle}
        />
        <SalonsDetailTrustRow
          location={location || (mapBranch ? "نمایش موقعیت در نشان" : null)}
          openStatus={openStatus}
          onOpenDirections={location || mapBranch ? () => setDirectionsOpen(true) : undefined}
        />
        <SalonsDetailDescription description={salon.description} />
        <SalonsDetailSocialStrip
          instagramHandle={salon.instagramHandle}
          whatsappNumber={salon.whatsappNumber}
          websiteUrl={salon.websiteUrl}
        />
        <SalonsDetailBranchPicker
          branches={activeBranches}
          selectedPublicId={selectedBranch?.publicId ?? null}
          onSelect={(publicId) => {
            setSelectedBranchId(publicId);
            setTab("services");
          }}
        />
        <div className="mt-6 px-safe-area">
          <div role="tablist" aria-label="بخش‌های سالن" className="flex gap-2">
            {(
              [
                { id: "services", label: "خدمات" },
                ...(showProductsTab ? [{ id: "products" as const, label: "محصولات" }] : []),
                { id: "reviews", label: "نظرات" },
              ] as const
            ).map((item) => {
              const selected = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    selected ? "bg-primary text-primary-foreground" : "bg-surface text-foreground-muted"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
        <div hidden={tab !== "services"}>
          <SalonsDetailServices
            salonId={salon.id}
            branches={salon.branches}
            branchPublicId={selectedBranch?.publicId ?? null}
            services={salon.services}
            initialItems={initialBranchServices}
          />
          <SalonsDetailAmenities branch={selectedBranch} showBranchName={activeBranches.length > 1} />
          <SalonsDetailHours workingHours={salon.workingHours} />
        </div>
        {showProductsTab ? (
          <div hidden={tab !== "products"}>
            <SalonsDetailProducts
              branches={salon.branches}
              branchPublicId={selectedBranch?.publicId ?? null}
              initialItems={initialBranchProducts}
            />
          </div>
        ) : null}
        <div hidden={tab !== "reviews"}>
          <SalonReviewsSection salonId={numericSalonId} initialPage={initialReviews} />
          {numericSalonId != null && (
            <div className="mt-4 px-safe-area pb-2">
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-[16px] border border-border py-3 text-sm font-medium text-error"
              >
                <WarningCircleIcon size={18} />
                گزارش سالن
              </button>
            </div>
          )}
        </div>
      </div>

      {numericSalonId != null && (
        <ReportSalonSheet
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          salonId={numericSalonId}
        />
      )}

      <SalonsDetailDirectionsSheet
        open={directionsOpen}
        onClose={() => setDirectionsOpen(false)}
        target={directionsTarget}
      />

      <SalonsDetailStickyCta salonId={salon.id} />
    </div>
  );
}
