import { useRouter } from "next/navigation";
import { IBranchService } from "@/services/domains/salons/types/booking-browse.type";
import { useCreateBooking } from "@/services/domains/booking/hooks/useCreateBooking";
import {
  getApiErrorMessage,
  getApiFieldErrorMessage,
  isSubscriptionFieldError,
  toBookingStartTime,
} from "@/services/domains/booking/utils/booking-mappers";
import { RouteAddress } from "@/shared/data/routeAddress";
import { useTokenStore } from "@/services/authentication-store/useTokenStore";
import { useRef } from "react";
import { useTokenHydrated } from "@/shared/hooks/useTokenHydrated";
import { getLoginHref } from "@/shared/utils/authRedirect";
import { clearBookDraft } from "../utils/bookDraft";
import { BOOK_TOTAL_STEPS } from "../components/BookProgressHeader";

interface UseBookConfirmParams {
  salonPublicId: string | undefined;
  branchPublicId: string | null;
  date: string | null;
  slotTime: string | null;
  resolvedStaffPublicId: string | null;
  offeringPublicIds: string[];
  selectedServices: IBranchService[];
  notes: string;
  persistDraftNow: () => void;
  /** Clears the picked time after create fails, so a fresh one is chosen from re-fetched slots. */
  onSlotRejected: () => void;
  onSelectionRejected: () => void;
  setError: (v: string) => void;
  setCreatedId: (v: string | null) => void;
  setStep: (updater: number | ((s: number) => number)) => void;
}

/** Final-step submit flow: login redirect, validation, customer-context switch, and create. */
export function useBookConfirm(params: UseBookConfirmParams) {
  const {
    salonPublicId,
    branchPublicId,
    date,
    slotTime,
    resolvedStaffPublicId,
    offeringPublicIds,
    selectedServices,
    notes,
    persistDraftNow,
    onSlotRejected,
    onSelectionRejected,
    setError,
    setCreatedId,
    setStep,
  } = params;

  const router = useRouter();
  const tokenReady = useTokenHydrated();
  const isLoggedIn = useTokenStore((s) => s.isLoggedIn);
  const { mutateAsync: createBooking, isPending: isCreating } =
    useCreateBooking();
  const submitting = useRef(false);

  const handleConfirm = async () => {
    if (submitting.current || isCreating) return;
    setError("");

    if (!tokenReady) return;
    if (!isLoggedIn) {
      persistDraftNow();
      router.push(getLoginHref(RouteAddress.SALONS.BOOK(salonPublicId!)));
      return;
    }

    if (
      !salonPublicId ||
      !branchPublicId ||
      !date ||
      !slotTime ||
      !resolvedStaffPublicId
    ) {
      setError("اطلاعات رزرو ناقص است.");
      return;
    }

    if (
      offeringPublicIds.length === 0 ||
      offeringPublicIds.length !== selectedServices.length
    ) {
      setError("شناسه offering برای برخی خدمات یافت نشد.");
      return;
    }

    if (selectedServices.some((service) => service.quote && Date.parse(service.quote.expiresAt) <= Date.now())) {
      setError("مهلت پیشنهاد تمام شده است. جزئیات جلسه مشاوره را دوباره باز کنید.");
      onSelectionRejected();
      setStep(1);
      return;
    }

    submitting.current = true;
    try {
      const res = await createBooking({
        salonPublicId,
        branchPublicId,
        startTime: toBookingStartTime(date, slotTime),
        notes: notes.trim() || null,
        services: selectedServices.map((service) => ({
          offeringPublicId: service.offeringPublicId,
          optionPublicId: service.selectedOptionPublicId,
          quantity: service.selectedOptionPublicId ? service.quantity ?? 1 : undefined,
          quotePublicId: service.quote?.id,
          targetOfferingPublicId: service.targetOfferingPublicId,
          staffPublicId: resolvedStaffPublicId,
        })),
      });
      clearBookDraft(salonPublicId);
      setCreatedId(res.data);
      setStep(BOOK_TOTAL_STEPS);
    } catch (e) {
      setError(
        getApiErrorMessage(
          e,
          "ثبت نوبت ناموفق بود. اگر این زمان پر شده، زمان دیگری را انتخاب کنید.",
          { audience: "customer" }
        )
      );
      // Usually the slot was taken meanwhile (backend contract): back to the date/time step,
      // which re-fetches free times on mount. A subscription lock can't be fixed by another
      // slot, so that one stays on the confirm step.
      if (["quotePublicId", "optionPublicId", "quantity", "targetOfferingPublicId"].some((field) => getApiFieldErrorMessage(e, field))) {
        onSelectionRejected();
        setStep(1);
      } else if (!isSubscriptionFieldError(e)) {
        onSlotRejected();
        setStep(3);
      }
    } finally {
      submitting.current = false;
    }
  };

  // Until the session is read, keep the confirm label as «ثبت نوبت» so a signed-in user
  // does not briefly see «ورود و ثبت نوبت».
  return { handleConfirm, isCreating, isLoggedIn: tokenReady ? isLoggedIn : true };
}
