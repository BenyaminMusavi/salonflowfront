import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { customerMoney, type DepositStatus, type Withdrawal } from "@/services/domains/customer-money/customerMoney.service";
import DigipayPreferenceCard from "@/app/(pages)/(private-routes)/dashboard/salon/DigipayPreferenceCard";
import { useDepositStatus } from "@/services/domains/customer-money/useDepositStatus";
import AppointmentMoney from "./AppointmentMoney";
import RefundCredits from "./RefundCredits";

vi.mock("@/services/domains/customer-money/customerMoney.service", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/services/domains/customer-money/customerMoney.service")>(),
  customerMoney: {
    status: vi.fn(), policy: vi.fn(),
    dispute: vi.fn(), openDispute: vi.fn(), credits: vi.fn(), withdrawal: vi.fn(),
    requestWithdrawal: vi.fn(), sendCode: vi.fn(), confirmWithdrawal: vi.fn(), preference: vi.fn(), savePreference: vi.fn(),
  },
}));

const at = (offset: number) => new Date(Date.now() + offset).toISOString();
const hold = (): DepositStatus => ({
  status: "none", attemptId: null, holdExpiresAt: at(60_000), amount: 0, depositPaid: false,
});
const policy = () => ({ terms: "مهلت اعتراض تا ۷۲ ساعت پس از پایان نوبت است.", opensAt: at(-30_000), closesAt: at(60_000) });

function mount(element: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}

function PaymentPanel({ id, showDispute }: { id: string; showDispute?: boolean }) {
  const payment = useDepositStatus(id);
  return <AppointmentMoney id={id} payment={payment} showDispute={showDispute} />;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(customerMoney.policy).mockResolvedValue(policy());
  vi.mocked(customerMoney.dispute).mockResolvedValue(null);
});

describe("customer online deposit", () => {
  it("does not show an expired hold as awaiting payment", async () => {
    vi.mocked(customerMoney.status).mockResolvedValue({ ...hold(), holdExpiresAt: at(-60000) });
    mount(<PaymentPanel id="expired" />);
    expect(await screen.findByText(/مهلت پرداخت پایان یافته/)).toBeVisible();
    expect(screen.queryByText(/در انتظار تأیید پرداخت/)).not.toBeInTheDocument();
  });

  it("keeps existing payments available for follow-up without any gateway action", async () => {
    let state = { ...hold(), status: "unknown", attemptId: "attempt-1" };
    vi.mocked(customerMoney.status).mockImplementation(async () => state);
    mount(<PaymentPanel id="booking-1" />);
    expect(await screen.findByText("نتیجه پرداخت هنوز مشخص نیست.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /زیبال|دیجی‌پی/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /درگاه/ })).not.toBeInTheDocument();
    state = { ...state, depositPaid: true, status: "succeeded", holdExpiresAt: null, amount: 150_000 };
    fireEvent.click(screen.getByRole("button", { name: "بررسی دوباره وضعیت" }));
    expect(await screen.findByText(/پرداخت بیعانه تأیید شد/)).toBeVisible();
  });

  it("loads the server's dispute after submission", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(customerMoney.status).mockResolvedValue({ ...hold(), status: "succeeded", depositPaid: true, holdExpiresAt: null });
    vi.mocked(customerMoney.openDispute).mockImplementation(async () => {
      vi.mocked(customerMoney.dispute).mockResolvedValue({ status: "under_review", refundTargetAt: null, refundReviewAt: null });
    });
    mount(<PaymentPanel id="booking-3" />);
    fireEvent.click(await screen.findByRole("button", { name: "ثبت اعتراض" }));
    expect(await screen.findByText("اعتراض در حال بررسی است.")).toBeVisible();
    expect(customerMoney.openDispute).toHaveBeenCalledWith("booking-3");
    confirm.mockRestore();
  });
});

it("uses the current terms version when the owner opts in", async () => {
  const preference = { enabled: false, available: true, termsVersion: "v2", terms: "شرایط جدید" };
  vi.mocked(customerMoney.preference).mockResolvedValue(preference);
  vi.mocked(customerMoney.savePreference).mockImplementation(async () => {
    const saved = { ...preference, enabled: true };
    vi.mocked(customerMoney.preference).mockResolvedValue(saved);
    return saved;
  });
  mount(<DigipayPreferenceCard salonId="salon-1" />);
  const enable = await screen.findByRole("button", { name: "فعال‌سازی دیجی‌پی" });
  expect(enable).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(enable);
  expect(await screen.findByText("فعال برای سالن")).toBeVisible();
  expect(customerMoney.savePreference).toHaveBeenCalledWith("salon-1", true, "v2");
});

it("confirms only the selected withdrawal and renders the returned bank state", async () => {
  const request: Withdrawal = { id: "withdrawal-1", amountRial: 500_000, cursor: 1, ibanLastFour: "1234",
    confirmedAtUtc: null, bankState: null, releasedAtUtc: null };
  vi.mocked(customerMoney.credits).mockResolvedValue([{ id: "credit-1", amountRial: 500_000, cursor: 1, creditedAtUtc: at(0) }]);
  vi.mocked(customerMoney.withdrawal).mockResolvedValue(request);
  vi.mocked(customerMoney.confirmWithdrawal).mockImplementation(async () => {
    const confirmed = { ...request, confirmedAtUtc: at(0), bankState: 1 };
    vi.mocked(customerMoney.withdrawal).mockResolvedValue(confirmed);
    return confirmed;
  });
  mount(<RefundCredits />);
  fireEvent.click(await screen.findByRole("button", { name: "ارسال کد برداشت" }));
  await screen.findByText(/کد به شماره موبایل/);
  fireEvent.change(screen.getByLabelText("کد پیامکی"), { target: { value: "۱۲۳۴۵" } });
  fireEvent.click(screen.getByRole("button", { name: "تأیید برداشت" }));
  expect(await screen.findByText(/در انتظار نتیجه بانک/)).toBeVisible();
  expect(customerMoney.sendCode).toHaveBeenCalledWith("credit-1");
  expect(customerMoney.confirmWithdrawal).toHaveBeenCalledWith("credit-1", "12345");
});

it("sends bank identity only when requesting withdrawal, using a Gregorian date-only payload", async () => {
  vi.mocked(customerMoney.credits).mockResolvedValue([{ id: "credit-2", amountRial: 500_000, cursor: 2, creditedAtUtc: at(0) }]);
  vi.mocked(customerMoney.withdrawal).mockResolvedValue(null);
  vi.mocked(customerMoney.requestWithdrawal).mockResolvedValue({
    id: "new-request", amountRial: 500_000, cursor: 2, ibanLastFour: "1234", confirmedAtUtc: null,
    bankState: null, releasedAtUtc: null,
  });
  mount(<RefundCredits />);
  fireEvent.click(await screen.findByText("درخواست برداشت"));
  fireEvent.change(screen.getByLabelText(/شماره شبا/), { target: { value: "۱۲۳۴۵۶۷۸۹۰۱۲۳۴۵۶۷۸۹۰۱۲۳۴" } });
  fireEvent.change(screen.getByLabelText("کد ملی"), { target: { value: "۰۱۲۳۴۵۶۷۸۹" } });
  fireEvent.click(screen.getByRole("button", { name: "انتخاب تاریخ تولد" }));
  fireEvent.change(screen.getByRole("combobox", { name: "سال" }), { target: { value: "1375" } });
  const firstDay = screen.getAllByRole("button", { pressed: false })[0];
  fireEvent.click(firstDay);
  expect(customerMoney.requestWithdrawal).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "احراز مالکیت و ثبت درخواست" }));
  expect(customerMoney.requestWithdrawal).toHaveBeenCalledWith("credit-2", {
    iban: "IR123456789012345678901234", nationalCode: "0123456789", birthDate: expect.stringMatching(/^199[67]-\d{2}-\d{2}$/),
  });
});
