import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import axiosInstance from "@/services/common/http/axios-instance";
import { AppointmentPriceChangePanel } from "./AppointmentPriceChangePanel";

it("posts only the customer's decision for the displayed version and shows the pending return", async () => {
  const latest = {
    id: "change", serviceName: "رنگ مو", status: "Proposed", previousPrice: 200_000, newPrice: 75_000,
    refundRequired: 0, offlineRefundAvailable: 0, reason: "دامنه خدمت کوچک‌تر شد",
  };
  const get = vi.spyOn(axiosInstance, "get").mockResolvedValue({ data: { lines: [], latest } });
  const post = vi.spyOn(axiosInstance, "post").mockResolvedValue({
    data: { lines: [], latest: { ...latest, status: "AwaitingRefund", refundRequired: 25_000 } },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    render(<QueryClientProvider client={client}><AppointmentPriceChangePanel appointmentId="appointment" /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "تأیید مبلغ جدید" }));
    expect(await screen.findByText(/مازاد بیعانه برای بازگشت/)).toBeVisible();
    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/api/appointments/appointment/price-changes/change/decision", { accept: true },
    );
    expect(screen.queryByRole("button", { name: "تأیید مبلغ جدید" })).toBeNull();
  } finally {
    get.mockRestore();
    post.mockRestore();
    client.clear();
  }
});
