import type { QueryClient } from "@tanstack/react-query";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { AVAILABLE_SLOTS_QUERY_KEY } from "@/services/domains/booking/hooks/useQueryAvailableSlots";
import { SALON_AVAILABILITY_QUERY_KEY } from "@/services/domains/appointments/hooks/useSalonAppointment";
import { AVAILABLE_DATES_QUERY_KEY } from "@/services/domains/salons/hooks/useQueryAvailableDates";
import { FIRST_AVAILABLE_QUERY_KEY } from "@/services/domains/salons/hooks/useQueryFirstAvailable";
import { SALON_AVAILABLE_SLOTS_QUERY_KEY } from "@/services/domains/salons/hooks/useQuerySalonAvailableSlots";
import { STAFF_AVAILABILITY_QUERY_KEY } from "@/services/domains/salons/hooks/useQueryStaffAvailability";

export const STAFF_LIST_QUERY_KEY = "STAFF_LIST_QUERY_KEY";
export const TEAM_SCHEDULE_QUERY_KEY = "TEAM_SCHEDULE_QUERY_KEY";
export const WORKING_SCHEDULES_QUERY_KEY = "WORKING_SCHEDULES_QUERY_KEY";
export const SPECIAL_SCHEDULES_QUERY_KEY = "SPECIAL_SCHEDULES_QUERY_KEY";

export const SALON_HOURS_OVERRIDES_QUERY_KEY = "SALON_HOURS_OVERRIDES";
export const SALON_WEEKLY_HOURS_QUERY_KEY = "SALON_WEEKLY_HOURS";
export const STAFF_TIME_BLOCKS_QUERY_KEY = "STAFF_TIME_BLOCKS_QUERY_KEY";

export const SCHEDULE_HISTORY_QUERY_KEY = "SCHEDULE_HISTORY";

const panelScheduleKeys = [
  SCHEDULE_HISTORY_QUERY_KEY,
  SALON_WEEKLY_HOURS_QUERY_KEY,
  SALON_HOURS_OVERRIDES_QUERY_KEY,
  STAFF_TIME_BLOCKS_QUERY_KEY,
  STAFF_LIST_QUERY_KEY,
  TEAM_SCHEDULE_QUERY_KEY,
  WORKING_SCHEDULES_QUERY_KEY,
  SPECIAL_SCHEDULES_QUERY_KEY,
  SALON_AVAILABILITY_QUERY_KEY,
];

const publicSalonAvailabilityKeys = [
  FIRST_AVAILABLE_QUERY_KEY,
  SALON_AVAILABLE_SLOTS_QUERY_KEY,
  AVAILABLE_SLOTS_QUERY_KEY,
];

// These legacy query keys identify a branch without including its salon.
const availabilityKeysWithoutSalonPrefix = [
  AVAILABLE_DATES_QUERY_KEY,
  STAFF_AVAILABILITY_QUERY_KEY,
];

export function getScheduleQueryScope() {
  const { salonId, salonPublicId } = useSalonContextStore.getState();
  return { salonId, salonPublicId };
}

export async function invalidateScheduleQueries(
  queryClient: QueryClient,
  salonId: number | null,
  salonPublicId: string | null,
) {
  await Promise.all([
    ...panelScheduleKeys.map((key) =>
      queryClient.invalidateQueries({ queryKey: salonId ? [key, salonId] : [key] })
    ),
    ...publicSalonAvailabilityKeys.map((key) =>
      queryClient.invalidateQueries({ queryKey: salonPublicId ? [key, salonPublicId] : [key] })
    ),
    ...availabilityKeysWithoutSalonPrefix.map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
  ]);
}
