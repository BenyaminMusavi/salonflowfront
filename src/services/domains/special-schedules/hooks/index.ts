"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import specialSchedulesService from "../special-schedules.service";
import { ISpecialScheduleRequest } from "../types/special-schedules.type";

import { getScheduleQueryScope, invalidateScheduleQueries, SPECIAL_SCHEDULES_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";

export { SPECIAL_SCHEDULES_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";

export const useQuerySpecialSchedules = (
  staffMemberId: number | undefined,
  params?: { from?: string; to?: string }
) => {
  const salonId = useSalonContextStore((s) => s.salonId);

  return useQuery({
    queryKey: [SPECIAL_SCHEDULES_QUERY_KEY, salonId, staffMemberId, params],
    queryFn: () => specialSchedulesService.listByStaff(staffMemberId!, params),
    enabled: !!salonId && !!staffMemberId,
  });
};

export const useMutateSpecialSchedules = () => {
  const queryClient = useQueryClient();
  const invalidate = (scope: ReturnType<typeof getScheduleQueryScope>) =>
    invalidateScheduleQueries(queryClient, scope.salonId, scope.salonPublicId);

  return {
    create: useMutation({
      mutationFn: (body: ISpecialScheduleRequest) => specialSchedulesService.create(body),
      onMutate: getScheduleQueryScope,
      onSuccess: (_data, _request, scope) => invalidate(scope),
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: ISpecialScheduleRequest }) =>
        specialSchedulesService.update(id, body),
      onMutate: getScheduleQueryScope,
      onSuccess: (_data, _request, scope) => invalidate(scope),
    }),
    remove: useMutation({
      mutationFn: (id: number) => specialSchedulesService.remove(id),
      onMutate: getScheduleQueryScope,
      onSuccess: (_data, _request, scope) => invalidate(scope),
    }),
  };
};

