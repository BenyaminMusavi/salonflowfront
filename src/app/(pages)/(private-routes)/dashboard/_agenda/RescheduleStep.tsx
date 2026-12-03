"use client";

import { useMemo, useState } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { Button } from "@/shared/components/primitives/button/Button";
import { Switch } from "@/shared/components/primitives/switch/Switch";
import {
  useMutateSalonAppointment,
  useQuerySalonAvailability,
} from "@/services/domains/appointments/hooks";
import type {
  ISalonAppointmentDetails,
  ISalonAvailabilitySlot,
} from "@/services/domains/appointments/types/appointments.type";
import { useQueryStaffForOfferings } from "@/services/domains/staff-profile/hooks/useQueryStaffForOfferings";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { utcToSalonYmd } from "@/shared/utils/salonTime";
import { cn } from "@/shared/utils/className";
import { NotifyCustomerCheckbox } from "../_components/NotifyCustomerCheckbox";
import type { DashboardToastState } from "../_components/DashboardToast";
import { formatClock } from "./AgendaRow";
import { DayPicker, dayLabel, pickerChip } from "./DayTimePicker";

/**
 * «جابه‌جایی»: a day, optionally another person, then one of that day's free slots from the
 * salon availability (the appointment itself excluded). Out-of-shift slots on request.
 */
export function RescheduleStep({
  details,
  transferOnly = false,
  requireNotification = false,
  onBack,
  onDone,
  onToast,
}: {
  details: ISalonAppointmentDetails;
  transferOnly?: boolean;
  requireNotification?: boolean;
  onBack: () => void;
  onDone: () => void;
  onToast: (t: DashboardToastState) => void;
}) {
  const salonPublicId = useSalonContextStore((s) => s.salonPublicId);
  const mutate = useMutateSalonAppointment();
  const offeringIds = useMemo(
    () => Array.from(new Set(details.services.map((s) => s.offeringPublicId))),
    [details.services]
  );
  const currentStaff = Array.from(new Set(details.services.map((s) => s.staffPublicId)));
  const singleStaff = currentStaff.length === 1 ? currentStaff[0] : undefined;

  const [day, setDay] = useState(utcToSalonYmd(details.startTime));
  const [staffPublicId, setStaffPublicId] = useState<string | undefined>(singleStaff);
  const [outside, setOutside] = useState(false);
  const [slot, setSlot] = useState<ISalonAvailabilitySlot | null>(null);
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [confirmedWithCustomer, setConfirmedWithCustomer] = useState(false);

  // People who can do every service of this appointment (only offered for one-person appointments).
  const candidatesQuery = useQueryStaffForOfferings(salonPublicId || undefined, offeringIds, {
    enabled: !!singleStaff || transferOnly,
    matchAll: true,
    branchPublicId: details.branch?.publicId,
  });
  const candidates = (candidatesQuery.data?.data ?? []).filter((candidate) => candidate.staffPublicId
    && (!transferOnly || candidate.staffPublicId !== singleStaff));

  const availability = useQuerySalonAvailability({
    from: day,
    to: day,
    offeringPublicIds: offeringIds,
    staffPublicId,
    branchPublicId: details.branch?.publicId,
    excludeAppointmentPublicId: details.publicId,
    includeOutsideHours: outside,
  }, { enabled: !transferOnly });
  const slots = availability.data?.data?.days?.find((d) => d.date === day)?.slots ?? [];

  const chosenStaff = staffPublicId ?? slot?.staff[0]?.publicId;
  const staffChanged = !!chosenStaff && !!singleStaff && chosenStaff !== singleStaff;

  const submit = async () => {
    if (transferOnly ? !chosenStaff || chosenStaff === singleStaff
      : !slot || (requireNotification && !confirmedWithCustomer)) return;
    const start = transferOnly ? details.startTime : slot!.startTime;
    try {
      await mutate.reschedule.mutateAsync({
        publicId: details.publicId,
        body: {
          newStartTime: start,
          newStaffPublicId: transferOnly || staffChanged ? chosenStaff : null,
          notifyCustomer: transferOnly || requireNotification || notifyCustomer,
          allowOutsideWorkingHours: slot?.outsideHours ?? false,
        },
      });
      onToast({ type: "success", message: transferOnly ? "پرسنل نوبت تغییر کرد. زمان نوبت حفظ شد." :
        `نوبت به ${dayLabel(day)} ساعت ${formatClock(start)} منتقل شد.` });
      onDone();
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "جابه‌جایی نوبت ناموفق بود.") });
    }
  };

  if (transferOnly) {
    return (
      <div className="flex flex-col gap-4">
        <button type="button" onClick={onBack} className="w-fit text-sm text-primary">بازگشت</button>
        <h3 className="font-bold">انتقال به پرسنل در همین زمان</h3>
        <p className="text-sm text-foreground-muted">
          {dayLabel(day)} ساعت {formatClock(details.startTime)} · زمان و مدت نوبت حفظ می‌شود.
        </p>
        {candidatesQuery.isLoading && <p className="text-sm text-foreground-muted">در حال بررسی پرسنل واجد شرایط…</p>}
        {candidatesQuery.isError && <p className="text-sm text-error">دریافت پرسنل واجد شرایط ناموفق بود.</p>}
        {candidatesQuery.isSuccess && candidates.length === 0 && <p className="text-sm text-foreground-muted">پرسنل جایگزین واجد شرایط پیدا نشد.</p>}
        <div className="flex flex-wrap gap-2">
          {candidates.map((candidate) => (
            <button type="button" key={candidate.staffMemberId}
              className={pickerChip(staffPublicId === candidate.staffPublicId)}
              onClick={() => setStaffPublicId(candidate.staffPublicId ?? undefined)}>
              {candidate.firstName || "پرسنل"}
            </button>
          ))}
        </div>
        <Button type="button" disabled={!staffPublicId || staffPublicId === singleStaff}
          isLoading={mutate.reschedule.isPending} onClick={() => void submit()}>
          بررسی دسترس‌پذیری و انتقال
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="بازگشت" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-hover">
          <ArrowRightIcon size={18} />
        </button>
        <p className="text-base font-bold text-foreground">جابه‌جایی نوبت</p>
      </div>
      <p className="text-xs text-foreground-muted">
        {details.customer?.fullName || "مشتری"} · الان {dayLabel(utcToSalonYmd(details.startTime))} ساعت {formatClock(details.startTime)}
      </p>

      <DayPicker
        name="reschedule-day"
        value={day}
        onChange={(d) => {
          setDay(d);
          setSlot(null);
        }}
      />

      {singleStaff && candidates.length > 1 ? (
        <section className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-foreground-muted">پرسنل</p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((c) => (
              <button
                key={c.staffMemberId}
                type="button"
                className={cn(pickerChip(staffPublicId === c.staffPublicId), "px-3")}
                onClick={() => {
                  setStaffPublicId(c.staffPublicId ?? undefined);
                  setSlot(null);
                }}
              >
                {c.firstName || "پرسنل"}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-foreground-muted">ساعت‌های آزاد</p>
          <label className="flex items-center gap-2 text-[11px] text-foreground-muted">
            خارج از شیفت هم
            <Switch checked={outside} onCheckedChange={(v) => { setOutside(v); setSlot(null); }} />
          </label>
        </div>
        {availability.isLoading ? (
          <p className="text-xs text-foreground-muted">در حال یافتن ساعت‌های آزاد…</p>
        ) : slots.length === 0 ? (
          <p className="rounded-[12px] bg-background-secondary px-3 py-3 text-xs text-foreground-muted">
            در این روز ساعت آزادی نیست. روز دیگری انتخاب کنید{outside ? "" : " یا «خارج از شیفت» را روشن کنید"}.
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {slots.map((s) => (
              <button
                key={s.startTime}
                type="button"
                onClick={() => { setSlot(s); setConfirmedWithCustomer(false); }}
                className={cn(
                  pickerChip(slot?.startTime === s.startTime),
                  "px-0",
                  s.outsideHours && slot?.startTime !== s.startTime && "border border-dashed border-warning text-warning"
                )}
              >
                {formatClock(s.startTime)}
              </button>
            ))}
          </div>
        )}
        {slot?.outsideHours ? (
          <p className="text-[11px] text-warning">این ساعت خارج از شیفت پرسنل است.</p>
        ) : null}
      </section>

      {requireNotification && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={confirmedWithCustomer}
            onChange={(event) => setConfirmedWithCustomer(event.target.checked)} />
          زمان انتخاب‌شده با مشتری هماهنگ شده است
        </label>
      )}
      {requireNotification ? <p className="text-xs text-foreground-muted">اعلان جابه‌جایی برای مشتری درخواست می‌شود.</p>
        : <NotifyCustomerCheckbox checked={notifyCustomer} onChange={setNotifyCustomer} />}

      <Button type="button" className="w-full rounded-[12px]" disabled={!slot || (requireNotification && !confirmedWithCustomer)} isLoading={mutate.reschedule.isPending} onClick={() => void submit()}>
        {slot ? `ثبت ${dayLabel(day)} · ${formatClock(slot.startTime)}` : "یک ساعت انتخاب کنید"}
      </Button>
    </div>
  );
}
