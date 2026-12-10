import { TResponse } from "@/services/common/data-types/SharedDataTypes";

export interface ConsultationQuote {
  id: string;
  price: number;
  durationMinutes: number;
  depositDue: number;
  expiresAt: string;
}

/** Salon/specialist view. The server omits this for anyone who may not read the record. */
export interface IConsultationSalon {
  quote?: ConsultationQuote | null;
  quoteDeclined?: boolean;
  id: string;
  status: string;
  customerNote?: string | null;
  outcomeNote?: string | null;
  recommendation?: string | null;
  needsFollowUp: boolean;
  targetOfferingPublicId?: string | null;
  targetServiceName?: string | null;
  specialistStaffPublicId: string;
  specialistName: string;
  outcomeRecordedByName?: string | null;
  outcomeRecordedAt?: string | null;
  releaseExpiresAt?: string | null;
}

/** Customer view. Outcome and recommendation are not on this contract. */
export interface IConsultationCustomer {
  quote?: ConsultationQuote | null;
  quoteDeclined?: boolean;
  targetOfferingPublicId?: string | null;
  status: string;
  customerNote?: string | null;
  targetServiceName?: string | null;
  releaseExpiresAt?: string | null;
}

export interface IRecordConsultationOutcome {
  outcomeNote?: string | null;
  recommendation?: string | null;
  needsFollowUp: boolean;
  allowTargetBooking: boolean;
  quotedPrice?: number;
  quotedDurationMinutes?: number;
}

export type TConsultationSalonEntity = TResponse<IConsultationSalon>;
export type TConsultationCustomerEntity = TResponse<IConsultationCustomer>;
