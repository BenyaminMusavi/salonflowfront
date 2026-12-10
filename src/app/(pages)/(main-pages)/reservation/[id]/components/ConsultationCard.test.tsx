import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import axiosInstance from "@/services/common/http/axios-instance";
import { ConsultationCard } from "./ConsultationCard";

it("declines only the displayed proposal after confirmation and removes the booking link", async () => {
  let declined = false;
  const expiresAt = new Date(Date.now() + 86_400_000).toISOString();
  const get = vi.spyOn(axiosInstance, "get").mockImplementation(async () => ({
    data: {
      status: "Completed", targetOfferingPublicId: "service", quoteDeclined: declined,
      releaseExpiresAt: declined ? null : expiresAt,
      quote: declined ? null : { id: "quote", price: 30_000, durationMinutes: 45, depositDue: 3_000, expiresAt },
    },
  }));
  const post = vi.spyOn(axiosInstance, "post").mockImplementation(async () => { declined = true; });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    render(<QueryClientProvider client={client}>
      <ConsultationCard appointmentPublicId="appointment" salonPublicId="salon" />
    </QueryClientProvider>);
    expect(await screen.findByRole("link", { name: "پذیرش پیشنهاد و انتخاب زمان" })).toHaveAttribute(
      "href", expect.stringContaining("quote=quote")
    );
    fireEvent.click(screen.getByRole("button", { name: "رد پیشنهاد" }));
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "تأیید رد پیشنهاد" }));
    expect(await screen.findByText("این پیشنهاد را رد کرده‌اید.")).toBeVisible();
    expect(post).toHaveBeenCalledWith("/api/consultations/mine/quotes/quote/decline");
    expect(screen.queryByRole("link", { name: "پذیرش پیشنهاد و انتخاب زمان" })).toBeNull();
  } finally {
    client.clear();
    get.mockRestore();
    post.mockRestore();
  }
});
