import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import axiosInstance from "@/services/common/http/axios-instance";
import AdminCancellationPoliciesView from "./AdminCancellationPoliciesView";

it("publishes a new policy version by policy ID and refreshes the list", async () => {
  const policyId = "e771dbdc-2848-4ba7-89c4-7c183aebfc0b";
  const values = {
    persianTitle: "متعادل", englishTitle: "Moderate", description: "",
    freeHours: 12, latePercent: 25, noShowPercent: 50, minimumDepositPercent: 25,
    graceMinutes: 10, isDefault: false, isActive: true, displayOrder: 1,
  };
  let policy = { ...values, policyId, versionId: "first-version" };
  const get = vi.spyOn(axiosInstance, "get").mockImplementation(async () => ({ data: [policy] }));
  const put = vi.spyOn(axiosInstance, "put").mockImplementation(async (_url, body) => {
    policy = { ...policy, ...(body as typeof values), versionId: "second-version" };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    render(<QueryClientProvider client={client}><AdminCancellationPoliciesView /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "ویرایش" }));
    fireEvent.change(screen.getByRole("textbox", { name: "عنوان فارسی" }), { target: { value: "متعادل جدید" } });
    fireEvent.click(screen.getByRole("button", { name: "انتشار سیاست" }));

    await waitFor(() => expect(screen.getByText("متعادل جدید")).toBeVisible());
    expect(put.mock.calls).toEqual([
      [`/api/admin/cancellation-policies/${policyId}`, { ...values, persianTitle: "متعادل جدید" }],
    ]);
    expect(get.mock.calls).toEqual([["/api/admin/cancellation-policies"], ["/api/admin/cancellation-policies"]]);
  } finally {
    client.clear();
    get.mockRestore();
    put.mockRestore();
  }
});
