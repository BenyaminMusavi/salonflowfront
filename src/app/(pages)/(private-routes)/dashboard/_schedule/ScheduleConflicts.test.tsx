import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ScheduleConflicts } from "./WeeklyScheduleEditor";

vi.mock("@/services/salon-context-store/useSalonContextStore", () => ({
  useSalonContextStore: (select: (state: { salonPublicId: string }) => unknown) =>
    select({ salonPublicId: "salon-for-conflict" }),
}));

describe("ScheduleConflicts", () => {
  it("opens the affected appointment in a new tab with its salon context", () => {
    render(<ScheduleConflicts title="نوبت متداخل" conflicts={[{
      appointmentPublicId: "20fcbe28-1234-4567-8abc-123456789000",
      startTime: "2026-12-04T09:00:00Z",
      endTime: "2026-12-04T09:30:00Z",
      customerName: "مشتری",
    }]} />);

    const link = screen.getByRole("link", { name: "جزئیات و تعیین تکلیف (زبانه جدید)" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("href",
      "/dashboard/schedules/appointment/20fcbe28-1234-4567-8abc-123456789000?salon=salon-for-conflict");
  });
});