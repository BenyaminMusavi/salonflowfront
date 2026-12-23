import { canStartDeposit, customerMoney } from "@/services/domains/customer-money/customerMoney.service";
import bookingService from "@/services/domains/booking/booking.service";
import type { BookingTermsPreview, CreateBookingRequest } from "@/services/domains/booking/types/booking.type";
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
import { useEffect, useRef, useState } from "react";
import { usePwaState } from "@/shared/pwa/installState";
import { useTokenHydrated } from "@/shared/hooks/useTokenHydrated";
import { getLoginHref } from "@/shared/utils/authRedirect";
import { clearBookDraft, getBookSubmission, type BookSubmission } from "@/services/domains/booking/utils/bookDraft";
import { isAxiosError } from "axios";

import { reportFunnelEvent } from "@/shared/seo/telemetry";

interface UseBookConfirmParams {
  salonPublicId: string | undefined;
  consultationId?: string;
  quoteId?: string | null;
  branchPublicId: string | null;
  date: string | null;
  slotTime: string | null;
  resolvedStaffPublicId: string | null;
  offeringPublicIds: string[];
  selectedServices: IBranchService[];
  notes: string;
  step: number;
  persistDraftNow: () => void;
  /** Clears the picked time after create fails, so a fresh one is chosen from re-fetched slots. */
  onSlotRejected: () => void;
  onSelectionRejected: () => void;
  setError: (v: string) => void;
  setCreatedId: (v: string | null) => void;
  setStep: (updater: number | ((s: number) => number)) => void;
}

/** Preview the current booking selection and submit only after the customer accepts its terms. */
export function useBookConfirm(params: UseBookConfirmParams) {
  const {
    salonPublicId,
    consultationId,
    quoteId,
    branchPublicId,
    date,
    slotTime,
    resolvedStaffPublicId,
    offeringPublicIds,
    selectedServices,
    notes,
    step,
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
  const submission = useRef<BookSubmission | null>(null);

  const [preview, setPreview] = useState<{ key: string; terms: BookingTermsPreview } | null>(null);
  const { offline } = usePwaState();
  useEffect(() => {
    if (offline) setPreview(null);
  }, [offline]);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const request: CreateBookingRequest | null = salonPublicId && branchPublicId && date && slotTime &&
    resolvedStaffPublicId && offeringPublicIds.length > 0 && offeringPublicIds.length === selectedServices.length
    ? {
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
    } : null;
  const key = request ? JSON.stringify([request.salonPublicId, request.branchPublicId, request.startTime, request.services]) : "";
  const terms = isLoggedIn && preview?.key === key ? preview.terms : null;
  const previewAttemptKey = useRef("");

  const loadTerms = async (payload: CreateBookingRequest) => {
    setIsPreviewing(true);
    setPreview(null);
    try {
      const result = await bookingService.previewTerms(payload);
      if (!result.termsToken) {
        setError("شرایط رزرو کامل دریافت نشد. دوباره تلاش کنید.");
        return;
      }
      setPreview({ key, terms: result });
    } catch (error) {
      setError(getApiErrorMessage(error, "دریافت شرایط رزرو ممکن نشد. دوباره تلاش کنید.", { audience: "customer" }));
    } finally {
      setIsPreviewing(false);
    }
  };

  // Confirm step shows the full summary and terms together, so the preview starts as soon as it opens.
  useEffect(() => {
    if (step !== 4 || !tokenReady || !isLoggedIn || !request || offline) return;
    if (preview?.key === key || previewAttemptKey.current === key) return;
    previewAttemptKey.current = key;
    void loadTerms(request);
    // loadTerms closes over the current request/key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, tokenReady, isLoggedIn, key, offline, preview?.key]);

  const handleConfirm = async () => {
    if (submitting.current || isCreating) return;
    setError("");

    if (!tokenReady || !request || !salonPublicId) return;
    if (navigator.onLine === false) {
      setPreview(null);
      setError("اتصال اینترنت قطع است. پس از اتصال، شرایط و زمان نوبت را دوباره بررسی کنید.");
      return;
    }
    if (!isLoggedIn) {
      persistDraftNow();
      const callback = RouteAddress.SALONS.BOOK(salonPublicId);
      const query = new URLSearchParams();
      if (consultationId) query.set("consultation", consultationId);
      if (quoteId) query.set("quote", quoteId);
      const search = query.toString();
      router.push(getLoginHref(search ? `${callback}?${search}` : callback));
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
      if (!terms?.termsToken) {
        await loadTerms(request);
        return;
      }
      const attempt = getBookSubmission(salonPublicId, JSON.stringify(request), submission.current);
      submission.current = attempt;
      const res = await createBooking({
        ...request, acceptedTermsToken: terms.termsToken, idempotencyKey: attempt.idempotencyKey,
      });
      const payment = await customerMoney.status(res.data).catch(() => undefined);
      if (payment && !payment.holdExpiresAt) reportFunnelEvent("booking_confirmed", res.data);
      clearBookDraft(salonPublicId);
      setCreatedId(res.data);
      if (canStartDeposit(payment)) {
        try {
          await customerMoney.redirectToDeposit(res.data);
          return;
        } catch {
          // The booking exists. Continue from its details if the gateway could not open.
        }
      }
      router.replace(RouteAddress.RESERVATION.DETAILS(res.data));
    } catch (e) {
      if (isAxiosError(e) && (!e.response || e.response.status >= 500 || e.response.status === 408)) {
        setError("نتیجه ثبت نوبت مشخص نیست. دوباره تأیید کنید تا نتیجه همین درخواست بررسی شود.");
        return;
      }
      if (getApiFieldErrorMessage(e, "acceptedTermsToken")) {
        setError("شرایط رزرو تغییر کرده است. شرایط تازه را بررسی و دوباره تأیید کنید.");
        await loadTerms(request);
        return;
      }
      setPreview(null);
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

  return {
    handleConfirm, terms, isCreating, isPreviewing, isLoggedIn, canConfirm: tokenReady && !!request,
    clearTerms: () => {
      previewAttemptKey.current = "";
      setPreview(null);
    },
  };
}
