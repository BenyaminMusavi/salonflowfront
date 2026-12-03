"use client";

import { useState } from "react";
import { Button } from "@/shared/components/primitives/button/Button";
import { DateField } from "@/shared/components/composites/date-picker/DateField";
import { formatSalonDayTime, salonTodayYmd, salonWallClockToUtcIso } from "@/shared/utils/salonTime";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useAppointmentCoordination } from "@/services/domains/appointments/hooks/useAppointmentCoordination";

export default function AppointmentCoordination({
  coordination, salon = false, canPropose, canRecordDelay,
}: {
  coordination: ReturnType<typeof useAppointmentCoordination>;
  salon?: boolean;
  canPropose: boolean;
  canRecordDelay?: boolean;
}) {
  const { delay, proposal, change } = coordination;
  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const pendingProposal = canPropose ? proposal.data : null;
  const run = async (action: Parameters<typeof change.mutateAsync>[0]) => {
    setError("");
    try {
      await change.mutateAsync(action);
      setEditing(false);
      setDay("");
      setTime("");
    } catch (err) {
      setError(getApiErrorMessage(err, "ثبت تغییر ممکن نشد. دوباره تلاش کنید."));
    }
  };

  if (!canPropose && !canRecordDelay && !delay.data?.recordedAt && !delay.isError) return null;

  return (
    <section aria-label="زمان نوبت" className="grid gap-2 rounded-2xl bg-surface-hover p-3 text-sm">
      {delay.isError && (
        <button type="button" onClick={() => void delay.refetch()} className="text-right text-error">
          دریافت وضعیت تأخیر ممکن نشد. تلاش مجدد
        </button>
      )}
      {delay.data?.recordedAt && (
        <p>تأخیر سالن ثبت شد · {formatSalonDayTime(delay.data.recordedAt)}
          {delay.data.canCancelWithoutPenalty && " · لغو بدون جریمه"}
        </p>
      )}
      {canRecordDelay && delay.isSuccess && !delay.data?.recordedAt && (
        <Button type="button" variant="outline" disabled={change.isPending} onClick={() => void run({ kind: "delay" })}>
          ثبت تأخیر سالن
        </Button>
      )}
      {canPropose && proposal.isError && (
        <button type="button" onClick={() => void proposal.refetch()} className="text-right text-error">
          دریافت پیشنهاد جابه‌جایی ممکن نشد. تلاش مجدد
        </button>
      )}
      {pendingProposal ? (
        <>
          <p>{pendingProposal.proposedBySalon ? "پیشنهاد سالن" : "پیشنهاد مشتری"} برای جابه‌جایی</p>
          <p>زمان فعلی · {formatSalonDayTime(pendingProposal.originalStartTime)}</p>
          <p>زمان پیشنهادی · {formatSalonDayTime(pendingProposal.proposedStartTime)}</p>
          <div className="flex flex-wrap gap-2">
            {pendingProposal.proposedBySalon !== salon && (
              <Button type="button" disabled={change.isPending}
                onClick={() => void run({ kind: "accept", proposalId: pendingProposal.id })}>تأیید زمان جدید</Button>
            )}
            <Button type="button" variant="outline" disabled={change.isPending}
              onClick={() => void run({ kind: "dismiss", proposalId: pendingProposal.id })}>
              {pendingProposal.proposedBySalon === salon ? "پس گرفتن پیشنهاد" : "رد پیشنهاد"}
            </Button>
          </div>
        </>
      ) : canPropose && proposal.isSuccess && (
        editing ? (
          <div className="grid gap-2">
            <DateField label="تاریخ پیشنهادی" value={day} onChange={setDay} min={salonTodayYmd()} />
            <label className="grid gap-1">ساعت پیشنهادی
              <input type="time" dir="ltr" value={time} onChange={(e) => setTime(e.target.value)}
                className="rounded-xl border border-input-border bg-input p-2" />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={!day || !time || change.isPending}
                onClick={() => void run({ kind: "propose", start: salonWallClockToUtcIso(day, time) })}>
                ارسال پیشنهاد
              </Button>
              <Button type="button" variant="outline" disabled={change.isPending} onClick={() => setEditing(false)}>انصراف</Button>
            </div>
          </div>
        ) : <Button type="button" variant="outline" onClick={() => setEditing(true)}>پیشنهاد جابه‌جایی</Button>
      )}
      {error && <p role="alert" className="text-error">{error}</p>}
    </section>
  );
}
