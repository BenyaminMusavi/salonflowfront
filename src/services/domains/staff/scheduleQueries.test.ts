import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { availableSlotsKey } from "@/services/domains/booking/hooks/availableSlotsKey";
import { SALON_AVAILABILITY_QUERY_KEY } from "@/services/domains/appointments/hooks/useSalonAppointment";
import { AVAILABLE_DATES_QUERY_KEY } from "@/services/domains/salons/hooks/useQueryAvailableDates";
import {
  invalidateScheduleQueries,
  SPECIAL_SCHEDULES_QUERY_KEY,
  STAFF_LIST_QUERY_KEY,
  TEAM_SCHEDULE_QUERY_KEY,
  WORKING_SCHEDULES_QUERY_KEY,
} from "./scheduleQueries";

describe("invalidateScheduleQueries", () => {
  it("invalidates the changed salon and branch availability without touching other salon schedules", async () => {
    const client = new QueryClient();
    const salon = 1;
    const otherSalon = 2;
    const publicSalon = "salon-one";
    const otherPublicSalon = "salon-two";
    const bookingSlots = availableSlotsKey.list({
      salonPublicId: publicSalon,
      branchPublicId: "branch",
      offeringPublicIds: ["offering"],
      date: "2026-12-04",
    });
    const affected = [
      [STAFF_LIST_QUERY_KEY, salon],
      [TEAM_SCHEDULE_QUERY_KEY, salon, "2026-12-01", "2026-12-07"],
      [WORKING_SCHEDULES_QUERY_KEY, salon, 1],
      [SPECIAL_SCHEDULES_QUERY_KEY, salon, 1],
      [SALON_AVAILABILITY_QUERY_KEY, salon],
      [AVAILABLE_DATES_QUERY_KEY, "branch"],
      bookingSlots,
    ] as const;
    const unaffected = [
      [TEAM_SCHEDULE_QUERY_KEY, otherSalon],
      [SPECIAL_SCHEDULES_QUERY_KEY, otherSalon, 2],
      [...availableSlotsKey.all, otherPublicSalon],
      ["customer", salon],
    ] as const;

    for (const key of [...affected, ...unaffected]) client.setQueryData(key, []);
    await invalidateScheduleQueries(client, salon, publicSalon);

    for (const key of affected) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    for (const key of unaffected) expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    client.clear();
  });
});
