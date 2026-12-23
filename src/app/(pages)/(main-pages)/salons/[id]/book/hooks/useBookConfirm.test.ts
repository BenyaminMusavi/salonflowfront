import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useBookConfirm } from "./useBookConfirm";
import type { IBranchService } from "@/services/domains/salons/types/booking-browse.type";

const { previewTerms, create, push, replace, session, status, redirectToDeposit } = vi.hoisted(() => ({
  status: vi.fn(), redirectToDeposit: vi.fn(),
  previewTerms: vi.fn(), create: vi.fn(), push: vi.fn(), replace: vi.fn(), session: { loggedIn: true },
}));
vi.mock("@/services/domains/customer-money/customerMoney.service", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/services/domains/customer-money/customerMoney.service")>(),
  customerMoney: { status, redirectToDeposit },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("@/shared/hooks/useTokenHydrated", () => ({ useTokenHydrated: () => true }));
vi.mock("@/services/authentication-store/useTokenStore", () => ({
  useTokenStore: Object.assign(
    (selector: (state: { isLoggedIn: boolean }) => boolean) => selector({ isLoggedIn: session.loggedIn }),
    { getState: () => ({ setRedirectUrl: vi.fn() }) },
  ),
}));
vi.mock("@/services/domains/booking/booking.service", () => ({ default: { previewTerms } }));
vi.mock("@/services/domains/booking/hooks/useCreateBooking", () => ({
  useCreateBooking: () => ({ mutateAsync: create, isPending: false }),
}));

const params = () => ({
  salonPublicId: "salon", branchPublicId: "branch", date: "2026-11-30", slotTime: "12:00",
  resolvedStaffPublicId: "staff", offeringPublicIds: ["offering"],
  selectedServices: [{ offeringPublicId: "offering", selectedOptionPublicId: "option", quantity: 2 }] as IBranchService[],
  notes: "", step: 1, persistDraftNow: vi.fn(), onSlotRejected: vi.fn(), onSelectionRejected: vi.fn(),
  setError: vi.fn(), setCreatedId: vi.fn(), setStep: vi.fn(),
});

beforeEach(() => {
  vi.resetAllMocks();
  session.loggedIn = true;
  status.mockResolvedValue({ status: "none", holdExpiresAt: null, depositPaid: false });
});

it("opens the gateway only when the saved booking is held for a deposit", async () => {
  previewTerms.mockResolvedValue({ termsToken: "accepted" });
  create.mockResolvedValue({ data: "booking" });
  status.mockResolvedValue({ status: "none", holdExpiresAt: new Date(Date.now() + 60_000).toISOString(), depositPaid: false });
  const { result } = renderHook(() => useBookConfirm(params()));

  await act(() => result.current.handleConfirm());
  await act(() => result.current.handleConfirm());
  expect(redirectToDeposit).toHaveBeenCalledWith("booking");
  expect(replace).not.toHaveBeenCalled();
});

it("sends the token only after acceptance and requires a fresh acceptance after terms change", async () => {
  const args = params();
  previewTerms.mockResolvedValueOnce({ termsToken: "old", totalDeposit: 10_000 })
    .mockResolvedValueOnce({ termsToken: "new", totalDeposit: 30_000 });
  create.mockRejectedValueOnce({ response: { data: { errors: [{ field: "acceptedtermstoken", message: "changed" }] } } })
    .mockResolvedValueOnce({ data: "booking" });
  const { result } = renderHook(() => useBookConfirm(args));

  await act(() => result.current.handleConfirm());
  expect(create).not.toHaveBeenCalled();
  expect(previewTerms).toHaveBeenCalledWith(expect.objectContaining({
    branchPublicId: "branch",
    startTime: "2026-11-30T08:30:00.000Z",
    services: [expect.objectContaining({ offeringPublicId: "offering", staffPublicId: "staff", optionPublicId: "option", quantity: 2 })],
  }));
  expect(previewTerms.mock.calls[0][0]).not.toHaveProperty("acceptedTermsToken");

  await act(() => result.current.handleConfirm());
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ acceptedTermsToken: "old" }));
  expect(result.current.terms?.totalDeposit).toBe(30_000);
  expect(args.setError).toHaveBeenCalledWith(expect.stringContaining("دوباره تأیید کنید"));
  expect(args.onSlotRejected).not.toHaveBeenCalled();

  await act(() => result.current.handleConfirm());
  expect(create).toHaveBeenCalledTimes(2);
  expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ acceptedTermsToken: "new" }));
  expect(args.setCreatedId).toHaveBeenCalledWith("booking");
});

it("preserves the booking draft and signs the customer in before preview", async () => {
  session.loggedIn = false;
  const args = { ...params(), consultationId: "consultation-1", quoteId: "quote-1" };
  const { result } = renderHook(() => useBookConfirm(args));
  await act(() => result.current.handleConfirm());
  expect(args.persistDraftNow).toHaveBeenCalled();
  expect(push).toHaveBeenCalledWith(expect.stringContaining("callback"));
  expect(decodeURIComponent(push.mock.calls[0][0])).toContain("consultation=consultation-1&quote=quote-1");
  expect(previewTerms).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

it("requires a fresh preview when the customer changes the quantity", async () => {
  const args = params();
  previewTerms.mockResolvedValueOnce({ termsToken: "two-units", totalDeposit: 10_000 })
    .mockResolvedValueOnce({ termsToken: "three-units", totalDeposit: 15_000 });
  create.mockResolvedValueOnce({ data: "booking" });
  const { result, rerender } = renderHook(useBookConfirm, { initialProps: args });

  await act(() => result.current.handleConfirm());
  expect(result.current.terms?.termsToken).toBe("two-units");

  rerender({
    ...args,
    selectedServices: [{ ...args.selectedServices[0], quantity: 3 }],
  });
  expect(result.current.terms).toBeNull();
  await act(() => result.current.handleConfirm());
  expect(create).not.toHaveBeenCalled();
  expect(result.current.terms?.termsToken).toBe("three-units");

  await act(() => result.current.handleConfirm());
  expect(create).toHaveBeenCalledWith(expect.objectContaining({
    acceptedTermsToken: "three-units",
    services: [expect.objectContaining({ optionPublicId: "option", quantity: 3 })],
  }));
  expect(replace).toHaveBeenCalledWith("/reservation/booking");
});
