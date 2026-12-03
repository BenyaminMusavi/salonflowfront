import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import BookConfirmStep from "./BookConfirmStep";

it("displays the price, deposit, and per-service policy from the booking preview", () => {
  render(<BookConfirmStep salonName="سالن نمونه" branchName="" date={null}
    slotTime={null} slotEndTime={null} staffLabel="" notes="" onNotesChange={vi.fn()} isLoggedIn
    terms={{ termsToken: "preview", totalPrice: 200_000, totalDeposit: 50_000, repeatNoShowDepositRequired: true,
      services: [{
        serviceName: "کوتاهی", startTime: "2026-11-30T10:00:00Z", endTime: "2026-11-30T10:45:00Z",
        price: 200_000, deposit: 50_000, policyTitle: "متعادل", graceMinutes: 15,
        cancellationTiers: [{ hoursBefore: 12, penaltyPercent: 50 }],
        lateCancellationPenalty: 25_000, noShowPenalty: 50_000,
      }],
    }} />);
  expect(screen.getByText("متعادل")).toBeVisible();
  expect(screen.getByText(/12 ساعت/)).toBeVisible();
  expect(screen.getByText(/مهلت مراجعه.*15 دقیقه/)).toBeVisible();
  expect(screen.getByText(/جریمهٔ لغو.*25,000 تومان/)).toBeVisible();
  expect(screen.getByText(/جریمهٔ مراجعه‌نکردن.*50,000 تومان/)).toBeVisible();
  expect(screen.getByText(/به‌دلیل سابقهٔ مراجعه‌نکردن/)).toBeVisible();
});
