import { utcToSalonTime } from "@/shared/utils/salonTime";
import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import { TResponse } from "@/services/common/data-types/SharedDataTypes";
import {
  IGetApprovedSalonsParams,
  IGetMapPinsParams,
  TMapPinsEntity,
  TSalonsEntity,
} from "@/services/domains/salons/types/salons.type";
import { TSalonEntity } from "@/services/domains/salons/types/salon.type";
import {
  IFirstAvailableSlot,
  IFirstAvailableSlotDto,
  IGetSalonAvailableSlotsParams,
  ISalonBrowseSlot,
  TAvailableDatesEntity,
  TBranchServicesEntity,
  TCalculatePriceEntity,
  TSalonAvailableSlotsEntity,
  TStaffAvailabilityEntity,
} from "@/services/domains/salons/types/booking-browse.type";
import { TimeSlotDto } from "@/services/domains/booking/types/booking.type";
import {
  IOnboardingBranch,
  IOnboardingService,
  IOnboardingStaff,
  ISaveBasicInfoRequest,
  IScheduleDay,
  TSalonOnboardingDraftEntity,
  TSaveBasicInfoEntity,
  TSaveBranchesEntity,
  TSaveServicesEntity,
  TSaveStaffEntity,
  TStaffRosterEntity,
  TUsernameAvailabilityEntity,
} from "@/services/domains/salons/types/onboarding.type";

/**
 * The «نزدیک من» point goes in a header, not the URL: IIS and the CDN log every URL (query string included) but not
 * custom headers, so the user's position never lands in an access log. The backend still accepts ?lat=&lng=.
 */
export function searchLocationHeaders(lat?: number, lng?: number): Record<string, string> | undefined {
  return lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
    ? { "X-Search-Location": `${lat},${lng}` }
    : undefined;
}

import type { BookingSelectionParams } from "@/services/domains/booking/types/booking.type";

class SalonService {
  async getApproved(params: IGetApprovedSalonsParams = {}) {
    return await axiosInstance.get<unknown, TSalonsEntity>(
      API_ADDRESS.SALON.APPROVED,
      {
        headers: searchLocationHeaders(params.lat, params.lng),
        // `amenities=a&amenities=b` (ASP.NET list binding), not axios' default `amenities[]=`.
        paramsSerializer: { indexes: null },
        params: {
          page: params.page ?? 1,
          pageSize: params.pageSize ?? 20,
          search: params.search || undefined,
          genderType: params.genderType,
          serviceTypePublicId: params.serviceTypePublicId,
          minPrice: params.minPrice,
          maxPrice: params.maxPrice,
          minRating: params.minRating,
          radiusKm: params.radiusKm,
          sort: params.sort,
          cityPublicId: params.cityPublicId,
          districtPublicId: params.districtPublicId,
          amenities: params.amenities?.length ? params.amenities : undefined,
        },
      }
    );
  }

  /** Pins for the map view. Pass the abort `signal` so a stale pan/zoom request is cancelled. */
  async getMapPins(params: IGetMapPinsParams, signal?: AbortSignal) {
    return await axiosInstance.get<unknown, TMapPinsEntity>(API_ADDRESS.SALON.MAP, {
      signal,
      headers: searchLocationHeaders(params.lat, params.lng),
      paramsSerializer: { indexes: null },
      params: {
        north: params.north,
        south: params.south,
        east: params.east,
        west: params.west,
        search: params.search || undefined,
        genderType: params.genderType,
        serviceTypePublicId: params.serviceTypePublicId,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
        minRating: params.minRating,
        cityPublicId: params.cityPublicId,
        districtPublicId: params.districtPublicId,
        amenities: params.amenities?.length ? params.amenities : undefined,
      },
    });
  }

  async getById(id: string) {
    return await axiosInstance.get<unknown, TSalonEntity>(
      API_ADDRESS.SALON.BY_ID(id)
    );
  }

  /** Public `/s/{username}` page. Only the current username resolves — an old one is 404. */
  async getByUsername(username: string) {
    return await axiosInstance.get<unknown, TSalonEntity>(
      API_ADDRESS.SALON.BY_USERNAME(username)
    );
  }

  /** Pass `salonPublicId` when editing so the salon's own current username counts as free. */
  async checkUsernameAvailability(username: string, salonPublicId?: string | null) {
    return await axiosInstance.get<unknown, TUsernameAvailabilityEntity>(
      API_ADDRESS.SALON.USERNAME_AVAILABILITY,
      { params: { username, salonPublicId: salonPublicId || undefined } }
    );
  }

  async getBranchServices(branchPublicId: string) {
    return await axiosInstance.get<unknown, TBranchServicesEntity>(
      API_ADDRESS.SALON.BRANCH_SERVICES(branchPublicId)
    );
  }

  /**
   * Bookable days for the chosen offerings (next 30 days). With `offeringPublicIds` the backend
   * checks real capacity for all services together; `staffPublicId` narrows it to one staff member.
   * (The legacy serviceTypePublicId-only form only checks working days — never use it for booking.)
   */
  async getAvailableDates(
    branchPublicId: string,
    offeringPublicIds: string[],
    staffPublicId?: string | null,
    selection?: BookingSelectionParams
  ) {
    return await axiosInstance.get<unknown, TAvailableDatesEntity>(
      API_ADDRESS.SALON.BRANCH_AVAILABLE_DATES(branchPublicId),
      {
        params: { offeringPublicIds, staffPublicId: staffPublicId || undefined, ...selection },
        paramsSerializer: { indexes: null },
      }
    );
  }

  /**
   * Earliest free slot among the staff who perform all the given offerings — one call instead of
   * scanning every staff member's day. Resolves to `null` when there is no free slot in the booking
   * window (404 / empty body).
   */
  async getFirstAvailable(params: BookingSelectionParams & {
    salonPublicId: string;
    branchPublicId: string;
    offeringPublicIds: string[];
  }): Promise<IFirstAvailableSlot | null> {
    try {
      const res = await axiosInstance.get<unknown, TResponse<IFirstAvailableSlotDto | null>>(
        API_ADDRESS.BOOKING.FIRST_AVAILABLE,
        { params, paramsSerializer: { indexes: null } }
      );
      const dto = res.data;
      if (!dto?.start || !dto.staffPublicId) return null;
      return {
        date: dto.date,
        time: toLocalTimeString(dto.start),
        endTime: toLocalTimeString(dto.end),
        staffPublicId: dto.staffPublicId,
        staffName: dto.staffName ?? null,
      };
    } catch (e) {
      if ((e as { response?: { status?: number } })?.response?.status === 404) return null;
      throw e;
    }
  }

  async getStaffAvailability(
    branchPublicId: string,
    serviceTypePublicId: string,
    date: string
  ) {
    return await axiosInstance.get<unknown, TStaffAvailabilityEntity>(
      API_ADDRESS.SALON.BRANCH_STAFF_AVAILABILITY(branchPublicId),
      { params: { serviceTypePublicId, date } }
    );
  }

  async calculatePrice(
    branchPublicId: string,
    serviceTypePublicIds: string[],
    staffPublicId?: string | null,
    /** UTC instant of the planned start: a special price valid at that moment is used. */
    startTime?: string | null,
    options?: Pick<BookingSelectionParams, "optionPublicIds" | "optionQuantities">
  ) {
    return await axiosInstance.get<unknown, TCalculatePriceEntity>(
      API_ADDRESS.SALON.BRANCH_CALCULATE_PRICE(branchPublicId),
      {
        params: {
          ...options,
          serviceTypePublicIds,
          staffPublicId: staffPublicId || undefined,
          startTime: startTime || undefined,
        },
        paramsSerializer: { indexes: null },
      }
    );
  }

  /**
   * GET /api/salons/available-slots was removed from the backend (SF-QA-022) — its logic
   * was a duplicate adapter over the same AvailabilityEngine behind GET /api/booking/slots,
   * which is [AllowAnonymous] and is the one endpoint that actually exists. Call that
   * endpoint here and adapt its response (a flat array of UTC start/end instants) back into
   * the ISalonAvailableSlots shape (local "HH:mm:ss" strings) the booking-wizard UI expects,
   * so BookSlotsStep / resolveSlotStaff don't need to change.
   */
  async getAvailableSlots(params: IGetSalonAvailableSlotsParams) {
    const res = await axiosInstance.get<unknown, TResponse<TimeSlotDto[]>>(
      API_ADDRESS.BOOKING.SLOTS,
      {
        params: {
          includeBooked: true,
          salonPublicId: params.salonPublicId,
          branchPublicId: params.branchPublicId,
          staffPublicId: params.staffProfilePublicId || undefined,
          offeringPublicIds: params.offeringPublicIds,
          date: params.date,
          optionPublicIds: params.optionPublicIds,
          optionQuantities: params.optionQuantities,
          quotePublicIds: params.quotePublicIds,
        },
        paramsSerializer: { indexes: null },
      }
    );

    const slots: ISalonBrowseSlot[] = (res.data ?? []).map((item) => ({
      isAvailable: item.isAvailable !== false,
      time: toLocalTimeString(item.start),
      endTime: toLocalTimeString(item.end),
      staffPublicId: item.staffPublicId ?? null,
    }));

    return { ...res, data: { slots } } satisfies TSalonAvailableSlotsEntity;
  }

  /* ---------- Onboarding ---------- */

  async getBusinessTypes() {
    return await axiosInstance.get<unknown, TResponse<{ id: string; code: string; name: string }[]>>(
      API_ADDRESS.BUSINESS_TYPE.BASE
    );
  }

  async saveBasicInfo(body: ISaveBasicInfoRequest) {
    return await axiosInstance.post<unknown, TSaveBasicInfoEntity>(
      API_ADDRESS.SALON.SAVE_BASIC_INFO,
      body
    );
  }

  /** Full server-side state of the caller's own in-progress salon, to resume the wizard on a
   * different device/browser than the one it was started on. */
  async getOnboardingDraft(salonPublicId: string) {
    return await axiosInstance.get<unknown, TSalonOnboardingDraftEntity>(
      API_ADDRESS.SALON.ONBOARDING_DRAFT(salonPublicId)
    );
  }

  async saveBranches(salonPublicId: string, branches: IOnboardingBranch[]) {
    return await axiosInstance.post<unknown, TSaveBranchesEntity>(
      API_ADDRESS.SALON.SAVE_BRANCHES(salonPublicId),
      { branches }
    );
  }

  async saveServices(salonPublicId: string, services: IOnboardingService[]) {
    return await axiosInstance.post<unknown, TSaveServicesEntity>(
      API_ADDRESS.SALON.SAVE_SERVICES(salonPublicId),
      { services }
    );
  }

  async saveStaff(salonPublicId: string, staff: IOnboardingStaff[]) {
    return await axiosInstance.post<unknown, TSaveStaffEntity>(
      API_ADDRESS.SALON.SAVE_STAFF(salonPublicId),
      { staff }
    );
  }

  /** Server's source of truth for the current roster — replaces the old localStorage draft. */
  async getStaff(salonPublicId: string) {
    return await axiosInstance.get<unknown, TStaffRosterEntity>(
      API_ADDRESS.SALON.STAFF_ROSTER(salonPublicId)
    );
  }

  /** Only the invited user's own JWT may call these (backend returns 401 otherwise). */
  async acceptStaffInvitation(salonPublicId: string, staffPublicId: string) {
    return await axiosInstance.post<unknown, void>(
      API_ADDRESS.SALON.ACCEPT_STAFF_INVITATION(salonPublicId, staffPublicId)
    );
  }

  async rejectStaffInvitation(salonPublicId: string, staffPublicId: string) {
    return await axiosInstance.post<unknown, void>(
      API_ADDRESS.SALON.REJECT_STAFF_INVITATION(salonPublicId, staffPublicId)
    );
  }

  async saveMedias(
    salonPublicId: string,
    files: File[],
    keepMediaPublicIds?: string[]
  ) {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    if (keepMediaPublicIds?.length) {
      form.append("keepMediaPublicIds", keepMediaPublicIds.join(","));
    }
    return await axiosInstance.post(
      API_ADDRESS.SALON.SAVE_MEDIAS(salonPublicId),
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
      }
    );
  }

  async saveMySchedule(salonPublicId: string, days: IScheduleDay[]) {
    return await axiosInstance.post(
      API_ADDRESS.SALON.SAVE_MY_SCHEDULE(salonPublicId),
      { days }
    );
  }

  async submitForReview(salonPublicId: string) {
    return await axiosInstance.post(
      API_ADDRESS.SALON.SUBMIT_FOR_REVIEW(salonPublicId)
    );
  }
}

const salonService = new SalonService();
export default salonService;

/**
 * GET /api/booking/slots and /first-available return UTC instants (e.g. "2026-09-05T05:30:00Z").
 * The booking wizard works with salon-local "HH:mm:ss" wall-clock strings, converted explicitly
 * through Asia/Tehran (backend contract) — never the device timezone, or a customer abroad would
 * see (and book) shifted times. booking-mappers.ts converts back the same way on create.
 */
function toLocalTimeString(iso: string): string {
  return utcToSalonTime(iso);
}
