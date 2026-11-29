import { useQuery } from "@tanstack/react-query";
import type { BookingSelectionParams } from "@/services/domains/booking/types/booking.type";
import salonService from "../salon.service";

export const CALCULATE_PRICE_QUERY_KEY = "CALCULATE_PRICE_QUERY_KEY";

export const useQueryCalculatePrice = (
  branchPublicId: string | null,
  serviceTypePublicIds: string[],
  staffPublicId?: string | null,
  enabled = true,
  startTime?: string | null,
  options?: Pick<BookingSelectionParams, "optionPublicIds" | "optionQuantities">
) => {
  const ids = [...serviceTypePublicIds].filter(Boolean);

  return useQuery({
    queryKey: [
      CALCULATE_PRICE_QUERY_KEY,
      branchPublicId,
      ids,
      staffPublicId ?? null,
      startTime ?? null,
      options,
    ],
    queryFn: () =>
      salonService.calculatePrice(branchPublicId!, ids, staffPublicId, startTime, options),
    enabled: enabled && !!branchPublicId && ids.length > 0,
  });
};
