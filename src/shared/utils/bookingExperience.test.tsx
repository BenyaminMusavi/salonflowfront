import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { whatsappHref } from "./phoneInput";
import { useDragScroll } from "../hooks/useDragScroll";
import { resolveGallery } from "@/app/(pages)/(main-pages)/salons/[id]/components/salons-details-hero/SalonsDetailHero";
import type { ISalon } from "@/services/domains/salons/types/salon.type";
import BookDateStep from "@/app/(pages)/(main-pages)/salons/[id]/book/components/BookDateStep";
import BookSlotsStep from "@/app/(pages)/(main-pages)/salons/[id]/book/components/BookSlotsStep";
import { summarizeAgenda } from "@/app/(pages)/(private-routes)/dashboard/_agenda/agendaUtils";
import { AppointmentStatus } from "@/services/common/enums/domain-enums";
import type { IAgendaItem } from "@/services/domains/appointments/types/appointments.type";

describe("booking experience", () => {
  it("keeps the cover, gallery and banner without repeating the logo or duplicate photos", () => {
    const salon = { coverImageUrl: "a", gallery: [{ url: "a" }, { imageUrl: "b" }], bannerImageUrl: "c", imageUrl: "logo" } as ISalon;
    expect(resolveGallery(salon)).toEqual(["a", "b", "c"]);
  });

  it("lets users inspect a fully booked day without opening closed days", () => {
    const select = vi.fn();
    render(<BookDateStep dates={[{ date: "2026-12-12", isAvailable: false, isFullyBooked: true },
      { date: "2026-12-13", isAvailable: false }]} selectedDate={null} onSelect={select} />);
    fireEvent.click(screen.getByRole("button", { name: /پر شده/ }));
    expect(select).toHaveBeenCalledWith("2026-12-12");
  });

  it.each(["09123456789", "+989123456789", "00989123456789", "۰۹۱۲۳۴۵۶۷۸۹"])("normalizes %s", (number) => {
    expect(whatsappHref(number)).toBe("https://wa.me/989123456789");
  });

  it("disables occupied starts and prefers a free specialist", () => {
    const select = vi.fn();
    const busy = { time: "09:00", endTime: "09:30", isAvailable: false };
    const free = { time: "10:00", endTime: "10:30", isAvailable: true };
    render(<BookSlotsStep slots={[busy, { ...free, isAvailable: false }, free]} selectedTime={null} onSelect={select} />);
    const full = screen.getByRole("button", { name: /پر شده/ });
    expect(full).toBeDisabled();
    fireEvent.click(full);
    expect(select).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /10:00/ }));
    expect(select).toHaveBeenCalledWith(free);
  });

  it("does not count unresolved appointments as waiting", () => {
    const scheduled = { status: AppointmentStatus.Scheduled } as IAgendaItem;
    expect(summarizeAgenda([scheduled, { ...scheduled, needsResolution: true }])).toMatchObject({ total: 2, remaining: 1 });
  });

  it("moves the RTL strip with the mouse and suppresses accidental clicks", () => {
    const click = vi.fn();
    function Strip() {
      const ref = useDragScroll<HTMLDivElement>();
      return <div ref={ref} style={{ direction: "rtl" }}><button onClick={click}>test category</button></div>;
    }
    const { getByText } = render(<Strip />);
    const button = getByText("test category");
    fireEvent.mouseDown(button, { clientX: 10 });
    fireEvent.mouseMove(window, { clientX: 60 });
    fireEvent.mouseUp(window);
    expect(button.parentElement?.scrollLeft).toBe(-50);
    fireEvent.click(button, { detail: 1 });
    expect(click).not.toHaveBeenCalled();
    fireEvent.wheel(button, { deltaY: 10 });
    expect(button.parentElement?.scrollLeft).toBe(-60);
  });
});
