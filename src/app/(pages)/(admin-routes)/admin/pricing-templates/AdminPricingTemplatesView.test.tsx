import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import axiosInstance from "@/services/common/http/axios-instance";
import AdminPricingTemplatesView from "./AdminPricingTemplatesView";

it("publishes template edits against the revision displayed in the admin editor", async () => {
  const initial = {
    templateId: "template", revisionId: "first-version", serviceTypePublicId: "hair", serviceTypeName: "رنگ مو",
    title: "رنگ", isActive: true, attributes: [{
      id: "first", title: "قد مو", kind: 1, required: true, isActive: true,
      options: [{ id: "short", title: "کوتاه" }],
    }],
  };
  let template = initial;
  const get = vi.spyOn(axiosInstance, "get").mockImplementation(async (url) => url === "/api/admin/pricing-templates"
    ? { data: [template] } : { data: [{ id: "hair", name: "رنگ مو" }] });
  const put = vi.spyOn(axiosInstance, "put").mockImplementation(async (_url, body) => {
    template = { ...template, ...(body as typeof initial), revisionId: "second-version" };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    render(<QueryClientProvider client={client}><AdminPricingTemplatesView /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "ویرایش" }));
    await screen.findByRole("option", { name: "رنگ مو" });
    fireEvent.change(screen.getByLabelText("عنوان قالب"), { target: { value: "رنگ و ترمیم" } });
    fireEvent.click(screen.getByRole("button", { name: "انتشار قالب" }));
    await waitFor(() => expect(screen.getByText("رنگ و ترمیم", { exact: true })).toBeVisible());
    expect(put).toHaveBeenCalledWith("/api/admin/pricing-templates/template",
      expect.objectContaining({ title: "رنگ و ترمیم", expectedRevisionId: "first-version", attributes: initial.attributes }));
  } finally {
    client.clear();
    get.mockRestore();
    put.mockRestore();
  }
});
