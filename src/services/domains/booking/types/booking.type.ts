import { TResponse } from "@/services/common/data-types/SharedDataTypes";

export interface TimeSlotDto {
  start: string;
  end: string;
  staffPublicId?: string | null;
  isAvailable: boolean;
}

export interface BookingSelectionParams {
  optionPublicIds?: string[];
  optionQuantities?: number[];
  quotePublicIds?: string[];
}

export interface GetAvailableSlotsRequest extends BookingSelectionParams {
  salonPublicId: string;
  branchPublicId: string;
  staffPublicId?: string | null;
  offeringPublicIds: string[];
  date: string;
}

export interface CreateBookingServiceLine {
  optionPublicId?: string;
  quantity?: number;
  quotePublicId?: string;
  targetOfferingPublicId?: string;
  offeringPublicId: string;
  staffPublicId: string;
}

export interface CreateBookingRequest {
  salonPublicId: string;
  branchPublicId?: string | null;
  startTime: string;
  notes?: string | null;
  services: CreateBookingServiceLine[];
}

export interface BookingTermsPreview {
  termsToken: string | null;
  totalPrice: number;
  totalDeposit: number;
  repeatNoShowDepositRequired: boolean;
  services: {
    serviceName: string | null;
    isPricePending?: boolean;
    estimatedMaximum?: number | null;
    startTime: string;
    endTime: string;
    price: number;
    deposit: number;
    policyTitle: string | null;
    graceMinutes: number;
    cancellationTiers: { hoursBefore: number; penaltyPercent: number }[] | null;
    lateCancellationPenalty: number;
    noShowPenalty: number;
  }[] | null;
}

export type AcceptedBookingRequest = CreateBookingRequest & { acceptedTermsToken: string; idempotencyKey?: string };

export type AvailableSlotsResponse = TimeSlotDto[];
/** Appointment.PublicId (Guid) */
export type CreateBookingResponse = string;

export type TCreateBookingEntity = TResponse<CreateBookingResponse>;
