import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import axiosInstance from "@/services/common/http/axios-instance";
import { SalonPolicySelect } from "./SalonPolicySelect";

vi.mock("@/services/salon-context-store/useSalonContextStore", () => ({
  useSalonContextStore: (select: (state: { salonId: number }) => number) => select({ salonId: 11 }),
}));

it("saves a salon default and clears a service override so it inherits the new default", async () => {
  const offeringId = "34748b0b-624a-4080-ae83-a8a2fcb28fd2";
  const strictId = "68c9d2d8-cbf4-49e4-bf8c-b0e228299071";
  const platformId = "e771dbdc-2848-4ba7-89c4-7c183aebfc0b";
  let salonPolicyId: string | null = null;
  let offerings = [{ offeringId, policyId: platformId }];
  const get = vi.spyOn(axiosInstance, "get").mockImplementation(async (url) => ({
    data: url.endsWith("/settings") ? { salonPolicyId, offerings } : [
      { policyId: platformId, persianTitle: "بدون جریمه", isDefault: true, isActive: true, freeHours: 0, latePercent: 0, noShowPercent: 0, minimumDepositPercent: 0, graceMinutes: 0 },
      { policyId: strictId, persianTitle: "سخت‌گیرانه", isActive: true, freeHours: 24, latePercent: 50, noShowPercent: 100, minimumDepositPercent: 25, graceMinutes: 10 },
    ],
  }));
  const put = vi.spyOn(axiosInstance, "put").mockImplementation(async (url, body) => {
    if (url.endsWith("/settings")) salonPolicyId = (body as { policyId: string | null }).policyId;
    else offerings = [];
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    render(<QueryClientProvider client={client}>
      <SalonPolicySelect />
      <SalonPolicySelect offeringId={offeringId} />
    </QueryClientProvider>);
    const defaultSelect = screen.getByRole("combobox", { name: /سیاست پیش‌فرض لغو سالن/ });
    const offeringSelect = screen.getByRole("combobox", { name: /سیاست لغو این خدمت/ });
    await waitFor(() => expect(offeringSelect).toHaveValue(platformId));

    fireEvent.change(defaultSelect, { target: { value: strictId } });
    await waitFor(() => expect(defaultSelect).toHaveValue(strictId));
    fireEvent.change(offeringSelect, { target: { value: "" } });
    await waitFor(() => expect(offeringSelect).toHaveValue(""));
    expect(screen.getAllByText(/لغو رایگان تا 24 ساعت قبل/)).toHaveLength(2);
    expect(put.mock.calls).toEqual([
      ["/api/salon/cancellation-policies/settings", { policyId: strictId }],
      [`/api/salon/cancellation-policies/settings/offerings/${offeringId}`, { policyId: null }],
    ]);
  } finally {
    client.clear();
    get.mockRestore();
    put.mockRestore();
  }
});
