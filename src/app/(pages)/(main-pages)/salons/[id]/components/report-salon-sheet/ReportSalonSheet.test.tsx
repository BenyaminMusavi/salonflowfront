import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import ReportSalonSheet from "./ReportSalonSheet";

const { submit } = vi.hoisted(() => ({ submit: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/services/authentication-store/useTokenStore", () => ({
  useTokenStore: (select: (state: { isLoggedIn: boolean }) => unknown) => select({ isLoggedIn: true }),
}));
vi.mock("@/services/domains/salon-reports/hooks/useMutateCreateSalonReport", () => ({
  useMutateCreateSalonReport: () => ({ mutateAsync: submit, isPending: false }),
}));

it("preserves edited report text on cancelled dismissal and closes the submitted result without confirmation", async () => {
  const close = vi.fn();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  try {
    render(<ReportSalonSheet open onClose={close} salonId={1} />);
    const notes = screen.getByPlaceholderText("جزئیات بیشتر…");
    fireEvent.change(notes, { target: { value: "متن گزارش" } });
    fireEvent.keyDown(notes, { key: "Escape" });
    expect(confirm).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
    expect(notes).toHaveValue("متن گزارش");

    fireEvent.click(screen.getByRole("button", { name: "ارسال گزارش" }));
    await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ description: "متن گزارش" })));
    fireEvent.click(await screen.findByRole("button", { name: "بستن" }));
    expect(close).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledOnce();
  } finally {
    confirm.mockRestore();
  }
});
