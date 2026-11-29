import type { GetAvailableSlotsRequest } from "../types/booking.type";

export const availableSlotsKey = {
  all: ["available-slots"] as const,

  list: (params: GetAvailableSlotsRequest) =>
    [
      ...availableSlotsKey.all,
      params.salonPublicId,
      params.branchPublicId,
      params.staffPublicId ?? null,
      params.date,
      [...params.offeringPublicIds].sort().join("-"),
      params.optionPublicIds ?? [],
      params.optionQuantities ?? [],
      params.quotePublicIds ?? [],
    ] as const,
};
