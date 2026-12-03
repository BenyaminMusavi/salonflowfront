"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import workingSchedulesService from "../working-schedules.service";
import { IWorkingScheduleRequest } from "../types/working-schedules.type";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";

import { getScheduleQueryScope, invalidateScheduleQueries, WORKING_SCHEDULES_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";

export { WORKING_SCHEDULES_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";

export const useQueryWorkingSchedules = (staffMemberId: number | undefined) => {
  const salonId = useSalonContextStore((s) => s.salonId);
  return useQuery({
    queryKey: [WORKING_SCHEDULES_QUERY_KEY, salonId, staffMemberId],
    queryFn: () => workingSchedulesService.listByStaff(staffMemberId!),
    enabled: !!salonId && !!staffMemberId,
  });
};

export const useMutateWorkingSchedules = () => {
  const queryClient = useQueryClient();
  const invalidate = (scope: ReturnType<typeof getScheduleQueryScope>) =>
    invalidateScheduleQueries(queryClient, scope.salonId, scope.salonPublicId);

  return {
    create: useMutation({
      mutationFn: (body: IWorkingScheduleRequest) => workingSchedulesService.create(body),
      onMutate: getScheduleQueryScope,
      onSuccess: (_data, _request, scope) => invalidate(scope),
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: IWorkingScheduleRequest }) =>
        workingSchedulesService.update(id, body),
      onMutate: getScheduleQueryScope,
      onSuccess: (_data, _request, scope) => invalidate(scope),
    }),
    remove: useMutation({
      mutationFn: (id: number) => workingSchedulesService.remove(id),
      onMutate: getScheduleQueryScope,
      onSuccess: (_data, _request, scope) => invalidate(scope),
    }),
  };
};

