import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import BookConfirmStep from "./BookConfirmStep";

it("shows online methods as text and tells the customer to pay the deposit at the salon", () => {
  render(<BookConfirmStep salonName="سالن نمونه" branchName="" services={[]} date={null}
    slotTime={null} slotEndTime={null} staffLabel="" notes="" onNotesChange={vi.fn()} isLoggedIn
    price={{ services: [], totalPrice: 200_000, totalDepositAmount: 50_000,
      amountDueNow: 50_000, remainingAfterDeposit: 150_000, freeCancellationWindowHours: 0 }} />);

  const methods = within(screen.getByRole("list", { name: "روش‌های پرداخت آنلاین" }));
  expect(methods.getByText("پرداخت آنلاین با زیبال")).toBeVisible();
  expect(methods.getByText("اعتبار چندقسطه دیجی‌پی")).toBeVisible();
  expect(methods.getAllByText("به‌زودی")).toHaveLength(2);
  expect(methods.queryByRole("button")).not.toBeInTheDocument();
  expect(methods.queryByRole("link")).not.toBeInTheDocument();
  expect(screen.getByText(/بیعانهٔ.*در سالن پرداخت می‌شود/)).toBeVisible();
  expect(screen.queryByText("بیعانه الان")).not.toBeInTheDocument();
});
