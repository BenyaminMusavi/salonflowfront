import { useQuery } from "@tanstack/react-query";
import salonService from "../salon.service";
import { IGetSalonAvailableSlotsParams } from "../types/booking-browse.type";

export const SALON_AVAILABLE_SLOTS_QUERY_KEY = "SALON_AVAILABLE_SLOTS_QUERY_KEY";

export const useQuerySalonAvailableSlots = (
  params: Partial<IGetSalonAvailableSlotsParams> & {
    enabled?: boolean;
  }
) => {
  const offeringPublicIds = [...(params.offeringPublicIds ?? [])]
    .filter(Boolean);
  const { optionPublicIds, optionQuantities, quotePublicIds } = params;
  const selection = { optionPublicIds, optionQuantities, quotePublicIds };

  const enabled =
    params.enabled !== false &&
    !!params.salonPublicId &&
    !!params.branchPublicId &&
    !!params.date &&
    offeringPublicIds.length > 0;

  return useQuery({
    queryKey: [
      SALON_AVAILABLE_SLOTS_QUERY_KEY,
      params.salonPublicId,
      params.branchPublicId,
      params.date,
      offeringPublicIds,
      selection,
      params.staffProfilePublicId ?? null,
    ],
    queryFn: () =>
      salonService.getAvailableSlots({
        salonPublicId: params.salonPublicId!,
        branchPublicId: params.branchPublicId!,
        date: params.date!,
        offeringPublicIds,
        ...selection,
        staffProfilePublicId: params.staffProfilePublicId,
      }),
    enabled,
    // Never cached (backend contract): a slot shown a minute ago may already be booked.
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });
};
