"use client";

import { reportFunnelEvent } from "@/shared/seo/telemetry";
import { usePwaState } from "@/shared/pwa/installState";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import TopNavigation from "@/shared/components/composites/layout/top-navigation/TopNavigation";
import { useQuerySalonById } from "@/services/domains/salons/hooks/useQuerySalonById";
import { useQueryBranchServices } from "@/services/domains/salons/hooks/useQueryBranchServices";
import { useQueryAvailableDates } from "@/services/domains/salons/hooks/useQueryAvailableDates";
import { useQuerySalonAvailableSlots } from "@/services/domains/salons/hooks/useQuerySalonAvailableSlots";
import {
  FIRST_AVAILABLE_QUERY_KEY,
  useQueryFirstAvailable,
} from "@/services/domains/salons/hooks/useQueryFirstAvailable";
import { useQueryClient } from "@tanstack/react-query";
import { useQueryStaffForOfferings } from "@/services/domains/staff-profile/hooks/useQueryStaffForOfferings";
import {
  IBranchService,
  IFirstAvailableSlot,
  ISalonBranch,
  ISalonBrowseSlot,
  IStaffAvailability,
} from "@/services/domains/salons/types/booking-browse.type";
import BookProgressHeader from "./components/BookProgressHeader";
import BookStickyCta from "./components/BookStickyCta";
import BookBranchStep from "./components/BookBranchStep";
import BookServicesStep from "./components/BookServicesStep";
import BookDateStep from "./components/BookDateStep";
import BookStaffStep from "./components/BookStaffStep";
import BookSlotsStep from "./components/BookSlotsStep";
import BookConfirmStep from "./components/BookConfirmStep";
import BookSuccessPanel from "./components/BookSuccessPanel";
import { useBookDraftPersistence } from "./hooks/useBookDraftPersistence";
import { useBookWizardNavigation } from "./hooks/useBookWizardNavigation";
import { useBookConfirm } from "./hooks/useBookConfirm";
import { resolveStaffFromSlotResponse } from "./utils/resolveSlotStaff";
import { useQueryMyConsultation } from "@/services/domains/consultations/hooks";
import { RouteAddress } from "@/shared/data/routeAddress";

/**
 * Customer booking wizard:
 * 1 services (+ branch picker for multi-branch salons) → 2 staff or «اولین نوبت» →
 * 3 date with its free times underneath → 4 preview and accept booking terms.
 *
 * «اولین نوبت» asks GET /api/booking/first-available once and prefills date, time and staff; the
 * date step then only loads that staff member's times. If the lookup fails, the date step falls
 * back to every staff member's free times and the staff is taken from the picked slot.
 */
export default function BookView() {
  const { offline } = usePwaState();
  const params = useParams<{ id: string }>();
  const salonPublicId = params?.id;
  // ?service=&branch= from the salon page's service rows (or «رزرو دوباره», which sends several
  // comma-separated offerings): start with those services picked.
  const searchParams = useSearchParams();
  const preselectService = searchParams.get("service");
  const expectedQuoteId = searchParams.get("quote");
  const consultationId = searchParams.get("consultation") ?? undefined;
  const consultationQuery = useQueryMyConsultation(consultationId);
  const consultation = consultationQuery.data?.data;
  const validQuote = consultation?.quote && consultation.quote.id === expectedQuoteId && Date.parse(consultation.quote.expiresAt) > Date.now()
    ? consultation.quote
    : undefined;
  const preselectBranch = searchParams.get("branch");
  const preselectApplied = useRef(false);
  const linkedBranchApplied = useRef(false);
  const queryClient = useQueryClient();

  const { data: salonRes, isLoading: salonLoading } = useQuerySalonById(salonPublicId);
  const salon = salonRes?.data;

  const branches: ISalonBranch[] = useMemo(
    () =>
      (salon?.branches ?? []).filter(
        (b): b is ISalonBranch => typeof b.publicId === "string" && b.publicId.length > 0
      ),
    [salon?.branches]
  );

  const [step, setStep] = useState(1);
  const [branchPublicId, setBranchPublicId] = useState<string | null>(null);
  const [branchName, setBranchName] = useState("");
  const [selectedServices, setSelectedServices] = useState<IBranchService[]>([]);
  const [staff, setStaff] = useState<IStaffAvailability | null>(null);
  const [useFirstAvailable, setUseFirstAvailable] = useState(false);
  const [firstAvailableResolved, setFirstAvailableResolved] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [resolvedStaffPublicId, setResolvedStaffPublicId] = useState<string | null>(null);
  const [resolvedStaffName, setResolvedStaffName] = useState<string | null>(null);
  const [slotTime, setSlotTime] = useState<string | null>(null);
  const [slotEndTime, setSlotEndTime] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [createdId, setCreatedId] = useState<string | null>(null);
  const firstAvailableErrorAdvanced = useRef(false);

  const clearSlot = () => {
    setSlotTime(null);
    setSlotEndTime(null);
  };

  /** Everything chosen after the services (staff, first-available, date, time). */
  const resetFromStaff = () => {
    setStaff(null);
    setUseFirstAvailable(false);
    setFirstAvailableResolved(false);
    setDate(null);
    setResolvedStaffPublicId(null);
    setResolvedStaffName(null);
    clearSlot();
  };

  const { data: branchServicesRes, isLoading: servicesLoading, refetch: refetchBranchServices } =
    useQueryBranchServices(branchPublicId);

  const branchServices = useMemo(
    () =>
      (branchServicesRes?.data ?? []).filter(
        (s) =>
          typeof s.offeringPublicId === "string" &&
          s.offeringPublicId.length > 0 &&
          typeof s.servicePublicId === "string" &&
          s.servicePublicId.length > 0
      ),
    [branchServicesRes?.data]
  );

  const offeringPublicIds = useMemo(
    () => selectedServices.map((s) => s.offeringPublicId).filter(Boolean),
    [selectedServices]
  );
  const optionLines = selectedServices.filter((service) => service.selectedOptionPublicId);
  const optionParams = {
    optionPublicIds: optionLines.map((service) => service.selectedOptionPublicId!),
    optionQuantities: optionLines.map((service) => service.quantity ?? 1),
  };
  const quote = consultationId && selectedServices.length === 1 &&
    selectedServices[0].offeringPublicId === consultation?.targetOfferingPublicId &&
    selectedServices[0].quote?.id === validQuote?.id ? validQuote : undefined;
  const selection = { ...optionParams, quotePublicIds: quote ? [quote.id] : undefined };
  const selectionValid = selectedServices.every((picked) => {
    const service = branchServices.find((row) => row.offeringPublicId === picked.offeringPublicId);
    if (!service) return false;
    if (quote) return service.isOnlineBookable !== false || service.priceEstimate?.from != null;
    if (service.isOnlineBookable === false) return false;
    if (picked.quote || expectedQuoteId) return false;
    const hasRelease = !!consultationId && !consultation?.quote &&
      consultation?.targetOfferingPublicId === picked.offeringPublicId &&
      Date.parse(consultation.releaseExpiresAt ?? "") > Date.now();
    if (service.requiresConsultationForOnlineBooking && !hasRelease) return false;
    if (picked.targetOfferingPublicId && selectedServices.length !== 1) return false;
    const option = service.options?.find((row) => row.id === picked.selectedOptionPublicId);
    if (picked.selectedOptionPublicId && !option) return false;
    const quantity = picked.quantity ?? 1;
    if (option && (!Number.isInteger(quantity) || quantity < 1 || quantity > option.maxQuantity)) return false;
    if ((service.options?.length || (service.priceEstimate?.from != null && !service.priceEstimate.allowsDirectBooking)) && !option) return false;
    return (service.requiredMainServiceTypePublicIds ?? []).length === 0 ||
      selectedServices.some((main) => !branchServices.find((row) => row.offeringPublicId === main.offeringPublicId)?.requiredMainServiceTypePublicIds?.length &&
        service.requiredMainServiceTypePublicIds?.includes(main.servicePublicId));
  });

  // Step 2 — staff who perform the selected services.
  const { data: staffProfilesRes, isLoading: staffLoading } = useQueryStaffForOfferings(
    salonPublicId,
    [...new Set(selectedServices.flatMap((service) => [service.offeringPublicId, ...(service.packageComponentOfferingPublicIds ?? [])]))],
    { enabled: selectionValid && step >= 2, branchPublicId, matchAll: true }
  );
  const staffProfiles = useMemo(() => staffProfilesRes?.data ?? [], [staffProfilesRes?.data]);
  const staffList: IStaffAvailability[] = useMemo(
    () =>
      staffProfiles
        .filter((p): p is typeof p & { staffPublicId: string } => !!p.staffPublicId)
        .map((p) => ({
          staffPublicId: p.staffPublicId,
          fullName: p.firstName || "پرسنل",
          profileImageUrl: p.avatarUrl ?? null,
          staffMemberId: p.staffMemberId,
        })),
    [staffProfiles]
  );

  // Step 2 — «اولین نوبت»: one lookup instead of every staff member's times.
  const firstAvailableQuery = useQueryFirstAvailable({
    salonPublicId,
    branchPublicId,
    offeringPublicIds,
    ...selection,
    enabled: selectionValid && useFirstAvailable && step === 2,
  });

  useEffect(() => {
    const found = firstAvailableQuery.data;
    if (!useFirstAvailable || firstAvailableResolved || !found) return;
    const name =
      found.staffName ||
      staffList.find((s) => s.staffPublicId === found.staffPublicId)?.fullName ||
      null;
    setDate(found.date);
    setSlotTime(found.time);
    setSlotEndTime(found.endTime);
    setResolvedStaffPublicId(found.staffPublicId);
    setResolvedStaffName(name);
    setStaff({ staffPublicId: found.staffPublicId, fullName: name ?? "پرسنل" });
    setFirstAvailableResolved(true);
    if (step === 2) setStep(3);
  }, [firstAvailableQuery.data, useFirstAvailable, firstAvailableResolved, staffList, step]);

  // Lookup failed: keep the fallback of every staff member's times, and open the date step.
  useEffect(() => {
    if (!useFirstAvailable) {
      firstAvailableErrorAdvanced.current = false;
      return;
    }
    if (step !== 2 || firstAvailableResolved || !firstAvailableQuery.isError) return;
    if (firstAvailableErrorAdvanced.current) return;
    firstAvailableErrorAdvanced.current = true;
    setStep(3);
  }, [step, useFirstAvailable, firstAvailableResolved, firstAvailableQuery.isError]);

  /** Whose calendar/times step 3 loads: the chosen or first-available staff; null = everyone. */
  const scheduleStaffPublicId = useFirstAvailable
    ? firstAvailableResolved
      ? resolvedStaffPublicId
      : null
    : (staff?.staffPublicId ?? null);

  // Step 3 — dates, and the free times of the selected date underneath.
  const { data: datesRes, isLoading: datesLoading } = useQueryAvailableDates(
    branchPublicId,
    offeringPublicIds,
    scheduleStaffPublicId,
    // Only while on the date step: with no cache, every visit to it re-asks (backend contract).
    { enabled: !offline && selectionValid && step === 3, selection }
  );

  const {
    data: slotsRes,
    isLoading: slotsLoading,
    isError: slotsError,
    refetch: refetchSlots,
  } = useQuerySalonAvailableSlots({
    salonPublicId: salonPublicId ?? undefined,
    branchPublicId: branchPublicId ?? undefined,
    date: date ?? undefined,
    offeringPublicIds,
    staffProfilePublicId: scheduleStaffPublicId,
    ...selection,
    enabled: !offline && selectionValid && step === 3 && !!date,
  });

  const dates = useMemo(() => datesRes?.data ?? [], [datesRes?.data]);

  // Opening the date step with nothing picked: take the first bookable day, so its free times
  // show right away instead of an empty page waiting for a tap.
  useEffect(() => {
    if (step !== 3 || date || datesLoading) return;
    const first = dates.find((d) => d.isAvailable && !!d.date);
    if (first?.date) setDate(first.date);
  }, [step, date, dates, datesLoading]);
  const slotsData = slotsRes?.data;
  const slots = slotsData?.slots ?? [];

  // The name alone; «اولین نوبت» is shown as a separate tag next to it on the confirm step.
  const staffLabel = staff?.fullName || resolvedStaffName || "—";

  const firstAvailableResult: IFirstAvailableSlot | null | undefined =
    firstAvailableResolved && date && slotTime && resolvedStaffPublicId
      ? {
          date,
          time: slotTime,
          endTime: slotEndTime ?? slotTime,
          staffPublicId: resolvedStaffPublicId,
          staffName: resolvedStaffName,
        }
      : firstAvailableQuery.isSuccess
        ? firstAvailableQuery.data
        : undefined;

  const { draftReadyRef, persistDraftNow } = useBookDraftPersistence({
    salonPublicId,
    createdId,
    step,
    branchPublicId,
    branchName,
    selectedServices,
    date,
    staff,
    useFirstAvailable,
    firstAvailableResolved,
    resolvedStaffPublicId,
    resolvedStaffName,
    slotTime,
    slotEndTime,
    notes,
    setStep,
    setBranchPublicId,
    setBranchName,
    setSelectedServices,
    setDate,
    setStaff,
    setUseFirstAvailable,
    setFirstAvailableResolved,
    setResolvedStaffPublicId,
    setResolvedStaffName,
    setSlotTime,
    setSlotEndTime,
    setNotes,
  });

  const { canGoNext, goNext, goBack } = useBookWizardNavigation({
    salonPublicId,
    branches,
    step,
    branchPublicId,
    selectedServices: selectionValid ? selectedServices : [],
    staff,
    useFirstAvailable,
    firstAvailableLoading: useFirstAvailable && firstAvailableQuery.isFetching && !firstAvailableResolved,
    // 404 «نوبت آزادی پیدا نشد»: the user has to pick a staff member manually instead.
    firstAvailableNone:
      useFirstAvailable &&
      !firstAvailableResolved &&
      firstAvailableQuery.isSuccess &&
      firstAvailableQuery.data === null,
    date,
    slotTime,
    resolvedStaffPublicId,
    draftReadyRef,
    setStep,
    setBranchPublicId,
    setBranchName,
    setError,
  });

  const { handleConfirm, terms, isCreating, isPreviewing, isLoggedIn, canConfirm, clearTerms } = useBookConfirm({
    salonPublicId,
    consultationId,
    quoteId: expectedQuoteId,
    branchPublicId,
    date,
    slotTime,
    resolvedStaffPublicId,
    offeringPublicIds,
    selectedServices: selectionValid ? selectedServices : [],
    notes,
    step,
    persistDraftNow,
    onSelectionRejected: () => {
      resetFromStaff();
      setSelectedServices((rows) => rows.map((row) => ({
        ...row, selectedOptionPublicId: undefined, quantity: undefined, quote: undefined,
      })));
      void refetchBranchServices();
      if (consultationId) void consultationQuery.refetch();
    },
    onSlotRejected: () => {
      clearSlot();
      // In fallback mode the staff came from the rejected slot; the next slot decides again.
      if (useFirstAvailable && !firstAvailableResolved) {
        setResolvedStaffPublicId(null);
        setResolvedStaffName(null);
      }
    },
    setError,
    setCreatedId,
    setStep,
  });

  useEffect(() => {
    if (preselectApplied.current || !preselectService || !draftReadyRef.current) return;
    const linkedBranch = branches.find((row) =>
      preselectBranch ? row.publicId === preselectBranch : row.name === searchParams.get("branchName"));
    if (linkedBranch && !linkedBranchApplied.current) {
      linkedBranchApplied.current = true;
      if (branchPublicId !== linkedBranch.publicId) {
        setBranchPublicId(linkedBranch.publicId);
        setBranchName(linkedBranch.name);
        return;
      }
    }
    if (!branchPublicId || servicesLoading || !branchServicesRes) return;
    if (consultationId && (consultationQuery.isPending || (expectedQuoteId && !validQuote))) return;
    preselectApplied.current = true;
    const wanted = preselectService.split(",").filter(Boolean);
    const picked = branchServices.filter((x) => wanted.includes(x.offeringPublicId))
      .filter((x) => !consultationId || x.offeringPublicId === consultation?.targetOfferingPublicId)
      .map((x) => validQuote ? { ...x, quote: validQuote, durationMinutes: validQuote.durationMinutes } : x);
    if (!picked.length) return;
    // A link from the salon page wins over an older draft of this salon.
    setStep(1);
    setSelectedServices(picked);
    resetFromStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectService, preselectBranch, branchPublicId, branches, branchServices, branchServicesRes, servicesLoading, consultationId, consultation, validQuote, consultationQuery.isPending, expectedQuoteId, searchParams]);

  useEffect(() => {
    if (step < 2 || step > 4 || !branchServicesRes || selectedServices.length === 0 ||
      (consultationId && consultationQuery.isPending) || selectionValid) return;
    setStep(1);
    setError(expectedQuoteId
      ? "این پیشنهاد دیگر در دسترس نیست. جزئیات جلسه مشاوره را دوباره باز کنید."
      : "شرایط یکی از خدمات تغییر کرده است. انتخاب خود را بررسی کنید.");
  }, [step, branchServicesRes, selectedServices.length, consultationId, consultationQuery.isPending, selectionValid, expectedQuoteId]);

  const selectBranch = (branch: ISalonBranch) => {
    if (consultationId && branch.publicId !== branchPublicId) preselectApplied.current = false;
    setBranchPublicId(branch.publicId);
    setBranchName(branch.name);
    setSelectedServices([]);
    resetFromStaff();
  };

  const toggleService = (svc: IBranchService) => {
    if (!selectedServices.some((row) => row.offeringPublicId === svc.offeringPublicId)) {
      reportFunnelEvent("booking_service_selected", svc.offeringPublicId);
    }
    setSelectedServices((prev) =>
      prev.some((s) => s.offeringPublicId === svc.offeringPublicId)
        ? prev.filter((s) => s.offeringPublicId !== svc.offeringPublicId)
        : svc.targetOfferingPublicId ? [svc] : [...prev.filter((row) => !row.targetOfferingPublicId), svc]
    );
    resetFromStaff();
  };

  const configureService = (svc: IBranchService) => {
    setSelectedServices((prev) => svc.targetOfferingPublicId ? [svc] : prev.map((row) =>
      row.offeringPublicId === svc.offeringPublicId ? svc : row));
    resetFromStaff();
  };

  const selectStaff = (s: IStaffAvailability) => {
    resetFromStaff();
    setStaff(s);
    setResolvedStaffPublicId(s.staffPublicId);
    setResolvedStaffName(s.fullName);
    setStep(3);
  };

  const selectFirstAvailable = () => {
    resetFromStaff();
    firstAvailableErrorAdvanced.current = false;
    setUseFirstAvailable(true);
    // Always re-ask, and drop the previous answer first: the earliest slot may have been taken
    // since, and a failed re-ask must not fall back to (and re-apply) the stale result.
    void queryClient.resetQueries({ queryKey: [FIRST_AVAILABLE_QUERY_KEY] });
  };

  const selectDate = (nextDate: string) => {
    setDate(nextDate);
    clearSlot();
    setError("");
    // Fallback mode (no first-available result): staff is decided by the slot picked below.
    if (useFirstAvailable && !firstAvailableResolved) {
      setResolvedStaffPublicId(null);
      setResolvedStaffName(null);
    }
  };

  const selectSlot = (slot: ISalonBrowseSlot) => {
    if (slot.isAvailable === false) return;
    reportFunnelEvent("booking_time_selected", `${date ?? ""}:${slot.time}`);
    setSlotTime(slot.time);
    setSlotEndTime(slot.endTime);
    setError("");

    if (scheduleStaffPublicId) {
      setResolvedStaffPublicId(scheduleStaffPublicId);
      setResolvedStaffName(staff?.fullName ?? resolvedStaffName);
      return;
    }

    const resolved = resolveStaffFromSlotResponse({ slot, slotsData, staffList, staffProfiles });
    if (!resolved?.staffPublicId) {
      setResolvedStaffPublicId(null);
      setResolvedStaffName(null);
      setError(
        "پرسنل این ساعت از پاسخ سرور مشخص نشد. پرسنل مشخصی انتخاب کنید یا دوباره تلاش کنید."
      );
      return;
    }
    setResolvedStaffPublicId(resolved.staffPublicId);
    setResolvedStaffName(resolved.fullName);
  };

  if (salonLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-foreground-muted">
        در حال بارگذاری…
      </div>
    );
  }

  if (!salon) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-safe-area text-center text-sm text-error">
        سالن یافت نشد.
      </div>
    );
  }

  if (createdId != null) {
    return <BookSuccessPanel bookingId={createdId} salonId={salonPublicId ?? salon.id} />;
  }

  const showBranchPicker = branches.length > 1;
  const showBranchChip = showBranchPicker && Boolean(branchName) && step > 1;

  return (
    <div className="flex flex-col pb-28">
      <TopNavigation
        fallbackHref={RouteAddress.SALONS.DETAILS(salonPublicId!)}
        onBack={() => { clearTerms(); goBack(); }}
        backLabel={step > 1 ? "مرحله قبل" : "بازگشت به صفحه سالن"}
      >
        {salon.name ? `رزرو نوبت · ${salon.name}` : "رزرو نوبت"}
      </TopNavigation>

      <BookProgressHeader step={step} branchChip={showBranchChip ? branchName : null} />

      <div className="mt-4 flex flex-col gap-4 px-safe-area">
        {error && (
          <p className="rounded-2xl bg-error/10 px-4 py-3 text-xs text-error">{error}</p>
        )}

        {step === 1 && (
          <>
            {showBranchPicker && (
              <BookBranchStep
                branches={branches}
                selectedBranchPublicId={branchPublicId}
                onSelect={selectBranch}
              />
            )}
            {branchPublicId && (
              <BookServicesStep
                services={branchServices}
                selectedServices={selectedServices}
                isLoading={servicesLoading}
                onToggle={toggleService}
                onConfigure={configureService}
                releasedOfferingId={consultationId && !consultation?.quote && Date.parse(consultation?.releaseExpiresAt ?? "") > Date.now() ? consultation?.targetOfferingPublicId : undefined}
                quoteAppointmentId={expectedQuoteId ? consultationId : undefined}
                quoteUnavailable={!!expectedQuoteId && !consultationQuery.isPending && !quote}
              />
            )}
          </>
        )}

        {step === 2 && (
          <BookStaffStep
            staffList={staffList}
            selectedStaffPublicId={staff?.staffPublicId ?? null}
            useFirstAvailable={useFirstAvailable}
            firstAvailable={{
              isLoading: firstAvailableQuery.isFetching && !firstAvailableResolved,
              result: firstAvailableResult,
              isError: firstAvailableQuery.isError,
            }}
            isLoading={staffLoading}
            onSelectFirstAvailable={selectFirstAvailable}
            onSelectStaff={selectStaff}
            onChangeServices={() => setStep(1)}
          />
        )}

        {step === 3 && offline && (
          <p role="status" className="text-sm text-foreground-muted">برای دیدن زمان‌های قابل رزرو به اینترنت وصل شوید.</p>
        )}
        {step === 3 && !offline && (
          <>
            <BookDateStep
              dates={dates}
              selectedDate={date}
              isLoading={datesLoading}
              onSelect={selectDate}
              onChangeServices={() => setStep(1)}
            />
            {date && (
              <BookSlotsStep
                slots={slots}
                selectedTime={slotTime}
                isLoading={slotsLoading}
                isError={slotsError}
                onSelect={selectSlot}
                onChangeStaff={() => setStep(2)}
                onRetry={() => {
                  void refetchSlots();
                }}
              />
            )}
          </>
        )}

        {step === 4 && (
          <BookConfirmStep
            salonName={salon.name}
            branchName={branchName}
            date={date}
            slotTime={slotTime}
            slotEndTime={slotEndTime}
            staffLabel={staffLabel}
            staffTag={useFirstAvailable ? "اولین نوبت" : null}
            serviceNames={selectedServices.map((service) => service.name).filter(Boolean)}
            terms={terms}
            termsLoading={isPreviewing}
            notes={notes}
            onNotesChange={setNotes}
            isLoggedIn={isLoggedIn}
          />
        )}
      </div>

      <BookStickyCta
        step={step}
        canContinue={!offline && (step === 4 ? canConfirm && (!isLoggedIn || !!terms) : canGoNext())}
        isCreating={isCreating || isPreviewing}
        confirmLabel={isCreating ? "در حال ثبت…" : isPreviewing ? "در حال دریافت شرایط…" : isLoggedIn ? "پذیرش شرایط و ثبت نوبت" : "ورود و مشاهدهٔ شرایط"}
        isLoggedIn={isLoggedIn}
        onBack={() => { clearTerms(); goBack(); }}
        onContinue={goNext}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
