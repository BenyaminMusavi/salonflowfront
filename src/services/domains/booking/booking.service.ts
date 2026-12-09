import axiosInstance from "@/services/common/http/axios-instance";

import {
  AcceptedBookingRequest,
  BookingTermsPreview,
  CreateBookingRequest,
  GetAvailableSlotsRequest,
  TCreateBookingEntity,
} from "./types/booking.type";

import type { TResponse } from "@/services/common/data-types/SharedDataTypes";
import { API_ADDRESS } from "@/services/common/apiAddress";

class BookingService {
  async getAvailableSlots(params: GetAvailableSlotsRequest) {
    return await axiosInstance.get(API_ADDRESS.BOOKING.SLOTS, {
      params: {
        salonPublicId: params.salonPublicId,
        branchPublicId: params.branchPublicId,
        staffPublicId: params.staffPublicId ?? undefined,
        offeringPublicIds: params.offeringPublicIds,
        optionPublicIds: params.optionPublicIds,
        optionQuantities: params.optionQuantities,
        quotePublicIds: params.quotePublicIds,
        date: params.date.split("T")[0],
      },
      paramsSerializer: {
        indexes: null,
      },
    });
  }

  async previewTerms(request: CreateBookingRequest) {
    const result = await axiosInstance.post<unknown, TResponse<BookingTermsPreview>>(
      API_ADDRESS.BOOKING.TERMS_PREVIEW, request
    );
    return result.data;
  }

  async create(request: AcceptedBookingRequest) {
    return await axiosInstance.post<unknown, TCreateBookingEntity>(
      API_ADDRESS.BOOKING.CREATE,
      {
        salonPublicId: request.salonPublicId,
        branchPublicId: request.branchPublicId ?? undefined,
        startTime: request.startTime,
        notes: request.notes ?? undefined,
        services: request.services,
        acceptedTermsToken: request.acceptedTermsToken,
      },
      { headers: { "Idempotency-Key": request.idempotencyKey } }
    );
  }
}

const bookingService = new BookingService();

export default bookingService;
