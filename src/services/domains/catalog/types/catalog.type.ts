import { TResponse } from "@/services/common/data-types/SharedDataTypes";
import type { DepositMode } from "@/services/common/enums/domain-enums";
import type { PricingAttribute, PricingAttributeSelection } from "../pricingTemplates.service";

/** «کمتر از `hoursBefore` ساعت مانده ← `penaltyPercent`٪ از مبلغ پرداخت‌شده ضبط می‌شود». */
export interface ICancellationTier {
  hoursBefore: number;
  penaltyPercent: number;
}

export interface ServiceOfferingOption {
  id?: string | null;
  name: string;
  price: number;
  durationMinutes: number;
  unitName?: string | null;
  maxQuantity: number;
  durationPerUnit: boolean;
  fixedPriceForQuantity?: boolean | null;
  attributeChoices?: PricingAttributeSelection[] | null;
  numericRates?: NonNullable<ServiceOfferingOption["numericRate"]>[] | null;
  numericRate?: {
    attributeId: string;
    pricePerStep: number;
    minutesPerStep: number;
    minimum?: number;
    maximum?: number;
    step?: number;
    remove?: boolean;
  } | null;
}

export interface ServicePriceEstimate {
  allowsDirectBooking?: boolean | null;
  from?: number | null;
  to?: number | null;
}

export interface OfferingConfiguration {
  pricingAttributes?: PricingAttribute[];
  consultationMode?: number;
  priceEstimate?: ServicePriceEstimate | null;
  options?: ServiceOfferingOption[];
  requiredMainServiceTypePublicIds?: string[];
  packageComponentOfferingPublicIds?: string[];
}

export interface IServiceOffering extends OfferingConfiguration {
  id: number;
  publishedTariffRevisionId?: string | null;
  /** ServiceOffering.PublicId — the Guid save-staff/staff-for-offerings/booking expect. */
  publicId: string;
  salonId: number;
  branchId?: number | null;
  serviceTypeId: number;
  serviceTypeName: string;
  displayName?: string | null;
  description?: string | null;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  basePrice: number;
  depositAmount?: number | null;
  isActive: boolean;
  isOnlineBookable: boolean;
  bookableStaffCount?: number;
  requiresDeposit: boolean;
  color?: string | null;
  depositMode?: DepositMode;
  /** Only for Percent. */
  depositPercent?: number | null;
  cancellationTiers?: ICancellationTier[] | null;
  /** null = same as the hardest tier — see effectiveNoShowPenaltyPercent. */
  noShowPenaltyPercent?: number | null;
  effectiveNoShowPenaltyPercent?: number | null;
}

interface IOfferingRequestCommon extends OfferingConfiguration {
  /** Omit to preserve the stored value. An empty string clears it. */
  displayName?: string;
  description?: string;
  branchId?: number | null;
  durationMinutes: number;
  basePrice: number;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  isOnlineBookable?: boolean;
  requiresDeposit?: boolean;
  depositAmount?: number | null;
  color?: string | null;
  depositMode?: DepositMode;
  depositPercent?: number | null;
  /** On update: undefined/null = unchanged, [] = remove the ladder. */
  cancellationTiers?: ICancellationTier[] | null;
  noShowPenaltyPercent?: number | null;
}

/**
 * The service type can only be chosen at creation — the update endpoint has no field
 * for it at all (UpdateServiceOfferingRequest never had one; SF-QA-037/EPIC-01's F12).
 * ServiceTypePublicId (not a numeric id) because GET api/service-type only ever returns
 * the type's Guid PublicId under `id` — there is no numeric id a client could send here.
 */
export interface ICreateOfferingRequest extends IOfferingRequestCommon {
  serviceTypePublicId: string;
  restorePublicId?: string | null;
}

export interface IUpdateOfferingRequest extends IOfferingRequestCommon {
  expectedTariffRevisionId?: string;
}

export interface IStaffService {
  id: number;
  staffMemberId: number;
  /** Guid form of staffMemberId — added so this page never has to fetch SalonById just to resolve one. */
  staffMemberPublicId?: string | null;
  staffName?: string | null;
  serviceOfferingId: number;
  /** Guid form of serviceOfferingId. */
  serviceOfferingPublicId?: string | null;
  customDurationMinutes?: number | null;
  customPrice?: number | null;
  isActive: boolean;
}

export interface IStaffServicesSyncRequest {
  services: Array<{
    serviceOfferingId: number;
    customPrice?: number | null;
    customDurationMinutes?: number | null;
    isActive: boolean;
  }>;
}

/** PricingPolicyType: 1 Standard (whole salon), 2 BranchSpecific, 3 StaffSpecific. */
export const PricingRuleScopeType = {
  Standard: 1,
  BranchSpecific: 2,
  StaffSpecific: 3,
} as const;

export interface IPricingRule {
  id: number;
  serviceTypeId: number;
  serviceOfferingId?: number | null;
  branchId?: number | null;
  staffMemberId?: number | null;
  price: number;
  durationMinutes?: number | null;
  isActive: boolean;
  validFrom?: string | null;
  validTo?: string | null;
  scopeType: number;
}

export interface ICreatePricingRuleRequest {
  serviceTypeId: number;
  scopeType: number;
  price: number;
  serviceOfferingId?: number | null;
  branchId?: number | null;
  staffMemberId?: number | null;
  durationMinutes?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
}

export type TCatalogOfferingsEntity = TResponse<IServiceOffering[]>;
export type TCatalogOfferingEntity = TResponse<IServiceOffering>;
export type TCatalogStaffServicesEntity = TResponse<IStaffService[]>;
export type TPricingRulesEntity = TResponse<IPricingRule[]>;
export type TPricingRuleEntity = TResponse<IPricingRule>;


/** Body of POST /api/catalog/offerings/{id}/staff — creates or updates the assignment. */
export interface IAssignOfferingStaffRequest {
  staffMemberId: number;
  customPrice?: number | null;
  customDurationMinutes?: number | null;
}
