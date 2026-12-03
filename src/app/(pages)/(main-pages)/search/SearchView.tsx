"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import SearchHeader from "./components/search-header/SearchHeader";
import SearchHero from "./components/search-hero/SearchHero";
import SearchCategories from "./components/search-categories/SearchCategories";
import SearchSortControl, { type TSearchSort } from "./components/search-sort-control/SearchSortControl";
import SearchCardGrid from "./components/search-card-grid/SearchCardGrid";
import SearchFilterSheet, {
  ISearchFilters,
} from "./components/search-filter-sheet/SearchFilterSheet";
import { useInfiniteApprovedSalons } from "@/services/domains/salons/hooks/useInfiniteApprovedSalons";
import { useQueryServiceTypes } from "@/services/domains/service-type/hooks/useQueryServiceTypes";
import { RouteAddress } from "@/shared/data/routeAddress";
import { GenderType } from "@/services/common/enums/domain-enums";
import { isMapConfigured } from "@/shared/map/mapConfig";
import MapErrorBoundary from "@/shared/map/MapErrorBoundary";
import SearchViewToggle, { type TSearchView } from "./components/search-view-toggle/SearchViewToggle";
import type { ISalonCard, ISalonMapPin } from "@/services/domains/salons/types/salons.type";
import { useCurrentPosition, useUserLocation } from "@/services/domains/locations/hooks/useUserLocation";
import { useUserLocationStore } from "@/services/domains/locations/store/useUserLocationStore";
import { isLocationFeatureEnabled } from "@/services/domains/locations/utils/userLocation";
import LocationChip from "@/shared/components/composites/user-location/LocationChip";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import { isInteractiveSearch, SEARCH_PAGE_SIZE, searchPageHref } from "./searchPagination";

// The whole map chunk (view + MapLibre + CSS) loads only when the «نقشه» view is shown.
const SearchMapView = dynamic(() => import("./components/search-map/SearchMapView"), { ssr: false });

export default function SearchView({
  page = 1,
  initialPage,
}: { page?: number; initialPage?: TPagedResult<ISalonCard> } = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const urlServiceTypePublicId = searchParams.get("serviceTypePublicId");
  const urlMinPrice = searchParams.get("minPrice") ?? "";
  const urlMaxPrice = searchParams.get("maxPrice") ?? "";
  const urlMinRating = searchParams.get("minRating");
  const urlGenderType = searchParams.get("genderType");
  const urlRadiusKm = searchParams.get("radiusKm");
  // Comma-separated amenity keys (`amenities=parking,free_wifi`) — survives refresh/share like the other filters.
  const urlAmenities = searchParams.get("amenities") ?? "";
  // `sort=newest` is a real API sort and lives in the URL, so it survives category / filter / list-map changes.
  const sort: TSearchSort = searchParams.get("sort") === "newest" ? "newest" : "recommended";
  // `view=map` survives refresh/share; the toggle is hidden (and the param ignored) while no basemap is configured.
  const view: TSearchView = isMapConfigured && searchParams.get("view") === "map" ? "map" : "list";

  const filters: ISearchFilters = useMemo(
    () => ({
      minPrice: urlMinPrice,
      maxPrice: urlMaxPrice,
      minRating: urlMinRating ? Number(urlMinRating) : null,
      genderType: urlGenderType ? (Number(urlGenderType) as GenderType) : null,
      radiusKm: urlRadiusKm ? Number(urlRadiusKm) : null,
      amenities: urlAmenities.split(",").map((k) => k.trim()).filter(Boolean),
    }),
    [urlMinPrice, urlMaxPrice, urlMinRating, urlGenderType, urlRadiusKm, urlAmenities]
  );

  const hasActiveFilters =
    filters.minPrice !== "" ||
    filters.maxPrice !== "" ||
    filters.minRating != null ||
    filters.genderType != null ||
    filters.radiusKm != null ||
    filters.amenities.length > 0;

  const [draftSearch, setDraftSearch] = useState(urlSearch);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // One location for the whole customer app (`useUserLocationStore`): the device position lives in memory only and is
  // never put in the URL; a manual city/district (only when the feature is on) is the saved choice. Never both at once.
  const location = useUserLocation();
  const currentPosition = useCurrentPosition();
  const coords = location.mode === "gps" && location.params.lat != null && location.params.lng != null
    ? { lat: location.params.lat, lng: location.params.lng }
    : null;
  const area = isLocationFeatureEnabled && location.mode === "manual"
    ? { cityPublicId: location.params.cityPublicId, districtPublicId: location.params.districtPublicId }
    : {};
  const locationLoading = currentPosition.loading;
  const locationError = currentPosition.error;

  // Branch selected on the map / from a card, and the "fly here" request that goes with it.
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ lat: number; lng: number; key: number } | null>(null);

  useEffect(() => {
    setDraftSearch(urlSearch);
  }, [urlSearch]);

  const syncUrl = useCallback(
    (next: {
      search?: string;
      serviceTypePublicId?: string | null;
      filters?: ISearchFilters;
    }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("page");
      const search =
        next.search !== undefined ? next.search.trim() : urlSearch.trim();
      if (search) params.set("search", search);
      else params.delete("search");

      const serviceTypePublicId =
        next.serviceTypePublicId !== undefined
          ? next.serviceTypePublicId
          : urlServiceTypePublicId;
      if (serviceTypePublicId != null && serviceTypePublicId !== "") {
        params.set("serviceTypePublicId", serviceTypePublicId);
      } else {
        params.delete("serviceTypePublicId");
      }

      const nextFilters = next.filters ?? filters;
      if (nextFilters.minPrice) params.set("minPrice", nextFilters.minPrice);
      else params.delete("minPrice");
      if (nextFilters.maxPrice) params.set("maxPrice", nextFilters.maxPrice);
      else params.delete("maxPrice");
      if (nextFilters.minRating != null)
        params.set("minRating", String(nextFilters.minRating));
      else params.delete("minRating");
      if (nextFilters.genderType != null)
        params.set("genderType", String(nextFilters.genderType));
      else params.delete("genderType");
      if (nextFilters.radiusKm != null)
        params.set("radiusKm", String(nextFilters.radiusKm));
      else params.delete("radiusKm");
      if (nextFilters.amenities.length)
        params.set("amenities", nextFilters.amenities.join(","));
      else params.delete("amenities");

      const qs = params.toString();
      router.replace(
        qs ? `${RouteAddress.SEARCH.BASE}?${qs}` : RouteAddress.SEARCH.BASE
      );
    },
    [router, searchParams, urlSearch, urlServiceTypePublicId, filters]
  );

  const setView = (next: TSearchView) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    if (next === "map") params.set("view", "map");
    else params.delete("view");
    const qs = params.toString();
    router.replace(qs ? `${RouteAddress.SEARCH.BASE}?${qs}` : RouteAddress.SEARCH.BASE);
  };

  const setSort = (next: TSearchSort) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    if (next === "newest") params.set("sort", "newest");
    else params.delete("sort");
    const qs = params.toString();
    router.replace(qs ? `${RouteAddress.SEARCH.BASE}?${qs}` : RouteAddress.SEARCH.BASE);
  };

  const selectOnMap = (branchPublicId: string, lat: number, lng: number) => {
    setSelectedBranchId(branchPublicId);
    setFocus({ lat, lng, key: Date.now() });
  };

  const handleShowOnMap = (salon: ISalonCard) => {
    if (!salon.branchPublicId || salon.latitude == null || salon.longitude == null) return;
    selectOnMap(salon.branchPublicId, salon.latitude, salon.longitude);
    setView("map");
  };

  // «نزدیک‌ترین به من»: GPS only on this tap. Turning it off returns to the saved city/district (never deleted by GPS).
  const handleToggleMyLocation = (next: boolean) => {
    if (!next) {
      useUserLocationStore.getState().stopGps();
      currentPosition.clearError();
      return;
    }
    void currentPosition.request();
  };

  const isPublicList = !isInteractiveSearch(Object.fromEntries(searchParams)) && !coords && !area.cityPublicId;
  const serverPage = isPublicList ? initialPage : undefined;
  const {
    data: salonsPages,
    isLoading,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isPlaceholderData,
  } = useInfiniteApprovedSalons({
    pageSize: SEARCH_PAGE_SIZE,
    search: urlSearch || undefined,
    serviceTypePublicId: urlServiceTypePublicId || undefined,
    minPrice: filters.minPrice ? Number(filters.minPrice) : undefined,
    maxPrice: filters.maxPrice ? Number(filters.maxPrice) : undefined,
    minRating: filters.minRating ?? undefined,
    genderType: filters.genderType ?? undefined,
    lat: coords?.lat,
    lng: coords?.lng,
    // A radius only makes sense around a reference point; the backend rejects it without lat/lng.
    radiusKm: coords && filters.radiusKm != null ? filters.radiusKm : undefined,
    sort: sort === "newest" ? "newest" : undefined,
    amenities: filters.amenities.length ? filters.amenities : undefined,
    ...area,
  }, !serverPage);

  const { data: serviceTypesRes, isLoading: typesLoading, isError: typesError } =
    useQueryServiceTypes();

  const salons = useMemo(
    () => serverPage?.items ?? salonsPages?.pages.flatMap((p) => p.data?.items ?? []) ?? [],
    [salonsPages, serverPage]
  );
  const categories = serviceTypesRes?.data ?? [];

  // Same filters as the list (no radius: the visible box is the area). Bounds and GPS are added by the map view.
  const mapFilters = useMemo(
    () => ({
      search: urlSearch || undefined,
      serviceTypePublicId: urlServiceTypePublicId || undefined,
      genderType: filters.genderType ?? undefined,
      minPrice: filters.minPrice ? Number(filters.minPrice) : undefined,
      maxPrice: filters.maxPrice ? Number(filters.maxPrice) : undefined,
      minRating: filters.minRating ?? undefined,
      amenities: filters.amenities.length ? filters.amenities : undefined,
      cityPublicId: area.cityPublicId,
      districtPublicId: area.districtPublicId,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- area is derived from these two ids
    [urlSearch, urlServiceTypePublicId, filters, area.cityPublicId, area.districtPublicId]
  );
  const manualArea = isLocationFeatureEnabled && location.mode === "manual" ? location.manual : null;
  const fitPoints = useMemo(() => {
    const points = salons
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s): [number, number] => [s.longitude as number, s.latitude as number]);
    // No salon with a pin in the chosen area yet: still open the map on that city/district, not on the default centre.
    if (points.length === 0 && manualArea) {
      const centre = manualArea.district ?? manualArea.city;
      points.push([centre.longitude, centre.latitude]);
    }
    return points;
  }, [salons, manualArea]);
  const handleSelectPin = (pin: ISalonMapPin) => selectOnMap(pin.branchPublicId, pin.latitude, pin.longitude);

  return (
    <div className="flex flex-col gap-5 pt-20 pb-32">
      <SearchHeader
        value={draftSearch}
        onChange={setDraftSearch}
        onSubmit={() => syncUrl({ search: draftSearch })}
        onOpenFilters={() => setFiltersOpen(true)}
        hasActiveFilters={hasActiveFilters}
      />
      {isLocationFeatureEnabled ? (
        <div className="px-safe-area">
          <LocationChip />
        </div>
      ) : null}
      {view === "list" ? <SearchHero salons={salons} /> : null}
      <SearchCategories
        categories={categories}
        selectedId={urlServiceTypePublicId}
        isLoading={typesLoading}
        isError={typesError}
        onSelect={(id) =>
          syncUrl({ serviceTypePublicId: id != null ? String(id) : null })
        }
      />
      {/* One row, one meaning each: how to show (فهرست / نقشه) and, for the list, in which order. */}
      <div className="flex items-center gap-2 px-safe-area">
        {isMapConfigured ? <SearchViewToggle value={view} onChange={setView} className={view === "map" ? "flex-1" : "shrink-0"} /> : null}
        {view === "list" ? <SearchSortControl value={sort} onChange={setSort} className="min-w-0 flex-1" /> : null}
      </div>
      {view === "map" ? (
        // A map chunk that cannot load/parse (offline, iOS < 16.4) stays a local fallback; the list keeps working.
        <MapErrorBoundary
          fallback={
            <div className="mx-4 flex flex-col items-center gap-3 rounded-[20px] bg-background-secondary p-6 text-center">
              <p className="text-sm text-foreground-muted">نقشه در این دستگاه بارگذاری نشد. می‌توانید فهرست سالن‌ها را ببینید.</p>
              <button type="button" onClick={() => setView("list")} className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">
                بازگشت به فهرست
              </button>
            </div>
          }
        >
          <SearchMapView
            filters={mapFilters}
            reference={coords}
            fitPoints={fitPoints}
            selectedBranchId={selectedBranchId}
            onSelectBranch={handleSelectPin}
            focus={focus}
            onBackToList={() => setView("list")}
          />
        </MapErrorBoundary>
      ) : (
        <>
          <SearchCardGrid
            salons={salons}
            isLoading={isLoading && !serverPage}
            isError={isError && !serverPage}
            hasMore={!serverPage && !!hasNextPage}
            isLoadingMore={isFetchingNextPage}
            onLoadMore={() => fetchNextPage()}
            withinRadius={coords != null && filters.radiusKm != null}
            withinArea={!!area.cityPublicId}
            isStale={isPlaceholderData && !serverPage}
            onShowOnMap={isMapConfigured ? handleShowOnMap : undefined}
          />
          {serverPage && (page > 1 || serverPage.hasNext) && (
            <nav aria-label="صفحه‌بندی سالن‌ها" className="mt-4 flex justify-center gap-4 px-safe-area text-sm font-bold text-primary">
              {page > 1 && <Link href={searchPageHref(page - 1)} prefetch={false}>صفحه قبل</Link>}
              {serverPage.hasNext && <Link href={searchPageHref(page + 1)} prefetch={false}>صفحه بعد</Link>}
            </nav>
          )}
        </>
      )}

      <SearchFilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={(next) => syncUrl({ filters: next })}
        useMyLocation={coords != null}
        onToggleMyLocation={handleToggleMyLocation}
        locationError={locationError}
        locationLoading={locationLoading}
      />
    </div>
  );
}
