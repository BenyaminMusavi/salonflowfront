import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { calendarDays, TeamSchedule } from "./TeamSchedule";

vi.mock("@/services/domains/auth/hooks/useQueryAuthMe", () => ({
  useQueryAuthMe: () => ({ data: { data: { userId: 1 } } }),
}));

vi.mock("@/shared/utils/salonTime", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/shared/utils/salonTime")>(),
  salonTodayYmd: () => "2026-12-03",
}));

vi.mock("@/services/salon-context-store/useSalonContextStore", () => ({
  useSalonContextStore: (select: (state: { salonPublicId: string }) => unknown) =>
    select({ salonPublicId: "current-salon" }),
}));

vi.mock("@/services/domains/staff/hooks", () => ({
  useQueryTeamSchedule: () => ({
    data: { data: [{
      staff: { publicId: "staff-one", staffMemberId: 1, fullName: "پرسنل یک", color: null },
      days: [{
        date: "2026-12-03", isOff: false, isException: false, ranges: [], appointmentsCount: 1,
        events: [{
          kind: "appointment", start: "2026-12-03T09:00:00Z", end: "2026-12-03T09:30:00Z",
          appointmentPublicId: "appointment-one", customerName: "مشتری نمونه",
        }],
      }],
    }] },
  }),
}));

describe("TeamSchedule", () => {
  it("uses a Saturday-first week and Jalali month boundaries", () => {
    expect(calendarDays("week", "2026-12-03")).toEqual([
      "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04",
    ]);
    const farvardin = calendarDays("month", "2026-03-25");
    expect(farvardin).toHaveLength(31);
    expect(farvardin[0]).toBe("2026-03-21");
    expect(farvardin.at(-1)).toBe("2026-04-20");
  });

  it("keeps the affected appointment accessible in daily and monthly views", () => {
    render(<TeamSchedule />);
    const calendar = screen.getByRole("region", { name: "تقویم کاری" });
    fireEvent.click(within(calendar).getByRole("button", { name: "روزانه" }));
    expect(within(calendar).getByRole("link", { name: /مشتری نمونه/ })).toHaveAttribute("href",
      "/dashboard/schedules/appointment/appointment-one?salon=current-salon");
    fireEvent.click(within(calendar).getByRole("button", { name: "ماهانه" }));
    expect(within(calendar).getByRole("link", { name: /مشتری نمونه/ })).toBeVisible();
    expect(within(calendar).getByRole("combobox", { name: "فیلتر پرسنل" })).toBeVisible();
  });
});
