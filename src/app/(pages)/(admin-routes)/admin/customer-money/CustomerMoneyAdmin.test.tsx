import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { API_ADDRESS } from "@/services/common/apiAddress";
import { readMoney, writeMoney } from "@/services/domains/customer-money/customerMoney.service";
import CustomerMoneyAdmin from "./CustomerMoneyAdmin";

vi.mock("@/services/domains/customer-money/customerMoney.service", () => ({
  readMoney: vi.fn(),
  writeMoney: vi.fn(),
}));

it("sends the refund proposal and approves only the separately saved server proposal", async () => {
  const disputes = API_ADDRESS.CUSTOMER_MONEY.ADMIN_DISPUTES;
  const dispute = { id: "dispute-1", appointmentId: "booking-1", openedAtUtc: "2026-11-19T12:00:00Z", upheld: true };
  let proposal: { refundPaymentId: string; proposedRefundAmountRial: number } | undefined;
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.mocked(readMoney).mockImplementation(async (path) =>
    (path === disputes ? [{ ...dispute, ...proposal }] : [{ id: "payment-1", heldAmountRial: 200_000 }]) as never);
  vi.mocked(writeMoney).mockImplementation(async (_method, path) => {
    if (path.endsWith("/refund-proposal")) proposal = { refundPaymentId: "payment-1", proposedRefundAmountRial: 12_345 };
    return undefined;
  });

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><CustomerMoneyAdmin /></QueryClientProvider>);
  const select = await screen.findByLabelText("پرداخت");
  expect(screen.queryByRole("button", { name: "تأیید مبلغ پیشنهادی استرداد" })).not.toBeInTheDocument();
  fireEvent.change(select, { target: { value: "payment-1" } });
  fireEvent.change(screen.getByLabelText("مبلغ پیشنهادی استرداد"), { target: { value: "1234" } });
  fireEvent.change(screen.getByLabelText("ریال اضافه"), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "ثبت پیشنهاد استرداد" }));
  expect(await screen.findByText(/پیشنهاد ثبت‌شده/)).toBeVisible();
  expect(writeMoney).toHaveBeenCalledWith("put", `${disputes}/dispute-1/refund-proposal`, { paymentId: "payment-1", amountRial: 12_345 });
  fireEvent.click(screen.getByRole("button", { name: "تأیید مبلغ پیشنهادی استرداد" }));
  expect(writeMoney).toHaveBeenCalledWith("post", `${disputes}/dispute-1/refund-approval`, { paymentId: "payment-1", amountRial: 12_345 });
  vi.restoreAllMocks();
});
