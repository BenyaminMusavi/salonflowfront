import type { IBranchAmenity } from "@/services/domains/amenities/types/amenities.type";
import type { DepositMode, PriceSource } from "@/services/common/enums/domain-enums";
import type { ICancellationTier } from "@/services/domains/catalog/types/catalog.type";
import type { OfferingConfiguration } from "@/services/domains/catalog/types/catalog.type";
import type { ConsultationQuote } from "@/services/domains/consultations/types";
import type { BookingSelectionParams } from "@/services/domains/booking/types/booking.type";
import { TResponse } from "@/services/common/data-types/SharedDataTypes";

/** Salon branch from public detail — identify by publicId (Guid). */
export interface ISalonBranch {
  publicId: string;
  /** Required for numeric-only endpoints (GET /api/appointments?branchId=, quick-book) — use publicId where a Guid is expected (e.g. branch day-board). */
  branchId: number;
  name: string;
  city?: string | null;
  /** Reference city/district of the branch; null for an older branch whose city is text only. */
  cityPublicId?: string | null;
  provincePublicId?: string | null;
  districtPublicId?: string | null;
  districtName?: string | null;
  address?: string | null;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  genderType?: number | string | null;
  /** Owner/staff view only — the public salon-detail endpoint only ever returns active branches
   * to anonymous/customer callers, so this is always true (or absent) there. */
  isActive?: boolean;
  /** Active amenities of this branch, ordered by category; empty = the «امکانات و رفاه» section is hidden. */
  amenities?: IBranchAmenity[] | null;
}

/** Branch catalog line — Guid-first for customer booking. */
export interface IBranchService extends OfferingConfiguration {
  optionRange?: {
    minimumPrice: number;
    maximumPrice: number;
    minimumDurationMinutes: number;
    maximumDurationMinutes: number;
  } | null;
  isOnlineBookable?: boolean;
  requiresConsultationForOnlineBooking?: boolean;
  selectedOptionPublicId?: string;
  quantity?: number;
  quote?: ConsultationQuote;
  targetOfferingPublicId?: string;
  offeringPublicId: string;
  servicePublicId: string;
  serviceTypeName?: string;
  name: string;
  categoryPublicId?: string | null;
  categoryName?: string | null;
  categorySortOrder?: number;
  description?: string | null;
  imageUrl?: string | null;
  durationMinutes: number;
  /** Effective price (special price / staff price already applied). */
  price: number;
  /** List price — struck through when higher than `price`. */
  basePrice?: number | null;
  priceSource?: PriceSource;
  /** UTC ISO, end of a timed special price. */
  specialPriceValidTo?: string | null;
  hasStaffPrices?: boolean;
  depositMode?: DepositMode;
  depositPercent?: number | null;
  requiresDeposit: boolean;
  depositAmount?: number | null;
}

export interface IAvailableDate {
  isFullyBooked?: boolean;
  date: string;
  isAvailable: boolean;
}

export interface IStaffAvailability {
  staffPublicId: string;
  fullName: string;
  profileImageUrl?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  /** @deprecated Prefer staffPublicId */
  staffId?: number | null;
  staffMemberId?: number | null;
}

export interface IPriceLine {
  optionPublicId?: string | null;
  durationMinutes?: number;
  quantity?: number;
  serviceTypePublicId: string;
  serviceName: string;
  price: number;
  basePrice?: number | null;
  priceSource?: PriceSource;
  specialPriceValidTo?: string | null;
  requiresDeposit: boolean;
  depositAmount?: number | null;
  depositMode?: DepositMode;
  /** This line's deposit; the quote's totalDepositAmount is the sum of these. */
  depositDue?: number | null;
  cancellationTiers?: ICancellationTier[] | null;
  noShowPenaltyPercent?: number | null;
  /** @deprecated Prefer serviceTypePublicId */
  serviceTypeId?: number | null;
}

export interface ICalculatePriceResult {
  services: IPriceLine[];
  totalPrice: number;
  totalDepositAmount: number;
  amountDueNow: number;
  remainingAfterDeposit: number;
  /** Biggest tier threshold across the services; 0 = cancelling is always free. */
  freeCancellationWindowHours: number;
}

export interface ISalonBrowseSlot {
  isAvailable?: boolean;
  time: string;
  endTime: string;
  /** Assigned staff Guid (booking/slots or browse) */
  staffPublicId?: string | null;
  /** Browse alias for assigned staff Guid */
  staffProfilePublicId?: string | null;
}

export interface ISalonAvailableSlots {
  /** Assigned staff when request used first-available (null staff) */
  staffPublicId?: string | null;
  staffProfilePublicId?: string | null;
  slots: ISalonBrowseSlot[];
}

export interface IGetSalonAvailableSlotsParams extends BookingSelectionParams {
  salonPublicId: string;
  branchPublicId: string;
  date: string;
  /** ServiceOffering Guids (not service-type Guids) — required by GET /api/booking/slots. */
  offeringPublicIds: string[];
  staffProfilePublicId?: string | null;
}

/** Raw GET /api/booking/first-available payload (start/end are UTC instants, like /booking/slots). */
export interface IFirstAvailableSlotDto {
  /** Salon-local calendar day of `start`, yyyy-MM-dd. */
  date: string;
  start: string;
  end: string;
  staffPublicId: string;
  staffName?: string | null;
}

/** «اولین نوبت» mapped for the wizard: local "HH:mm:ss" times, like ISalonBrowseSlot. */
export interface IFirstAvailableSlot {
  date: string;
  time: string;
  endTime: string;
  staffPublicId: string;
  staffName: string | null;
}

export type TBranchServicesEntity = TResponse<IBranchService[]>;
export type TAvailableDatesEntity = TResponse<IAvailableDate[]>;
export type TStaffAvailabilityEntity = TResponse<IStaffAvailability[]>;
export type TCalculatePriceEntity = TResponse<ICalculatePriceResult>;
export type TSalonAvailableSlotsEntity = TResponse<ISalonAvailableSlots>;
