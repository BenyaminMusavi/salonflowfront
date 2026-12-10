"use client";

import { useEffect, useState } from "react";
import { MoneyInput } from "@/shared/components/primitives/input/MoneyInput";
import { DurationPicker } from "@/shared/components/primitives/input/DurationPicker";
import { isValidServiceDuration } from "@/shared/utils/serviceDuration";
import { Button } from "@/shared/components/primitives/button/Button";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useQuerySalonConsultation, useRecordConsultationOutcome } from "@/services/domains/consultations/hooks";
import { formatSalonDateTime } from "@/shared/utils/salonTime";
import type { DashboardToastState } from "../_components/DashboardToast";

const STATUS_FA: Record<string, string> = {
  Scheduled: "زمان‌بندی شده",
  AwaitingOutcome: "در انتظار نتیجه",
  Completed: "نتیجه ثبت شده",
  Cancelled: "لغو شده",
  NoShow: "عدم حضور",
};

function canWrite(status: string) {
  return status === "AwaitingOutcome" || status === "Completed";
}

/** Consultation on this appointment. Hidden when the server has no record or refuses the caller. */
export function ConsultationBlock({
  appointmentPublicId,
  onToast,
}: {
  appointmentPublicId: string;
  onToast: (toast: DashboardToastState) => void;
}) {
  const query = useQuerySalonConsultation(appointmentPublicId);
  const save = useRecordConsultationOutcome(appointmentPublicId);
  const record = query.data?.data;
  const [outcomeNote, setOutcomeNote] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [needsFollowUp, setNeedsFollowUp] = useState(false);
  const [allowBooking, setAllowBooking] = useState(false);
  const [quotedPrice, setQuotedPrice] = useState<number | null>(null);
  const [quotedDuration, setQuotedDuration] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!record) return;
    setOutcomeNote(record.outcomeNote ?? "");
    setRecommendation(record.recommendation ?? "");
    setNeedsFollowUp(record.needsFollowUp);
    setAllowBooking(!!record.releaseExpiresAt);
    setQuotedPrice(record.quote?.price ?? null);
    setQuotedDuration(record.quote?.durationMinutes ?? null);
    setError("");
  }, [record]);

  if (query.isLoading) {
    return <div className="h-24 animate-pulse rounded-[16px] bg-background-secondary" />;
  }
  if (query.isError) {
    return (
      <p className="rounded-[16px] bg-error/10 px-4 py-3 text-xs text-error">
        {getApiErrorMessage(query.error, "مشاوره بارگذاری نشد.")}
      </p>
    );
  }
  if (!record) return null;

  const writable = canWrite(record.status);
  const submit = async () => {
    setError("");
    if (allowBooking && (quotedPrice != null || quotedDuration != null) &&
      (quotedPrice == null || quotedPrice <= 0 || !isValidServiceDuration(quotedDuration))) {
      setError("برای پیشنهاد قطعی، مبلغ و مدت معتبر وارد کنید.");
      return;
    }
    try {
      await save.mutateAsync({
        consultationPublicId: record.id,
        body: {
          outcomeNote: outcomeNote.trim() || null,
          recommendation: recommendation.trim() || null,
          needsFollowUp,
          allowTargetBooking: !!record.targetOfferingPublicId && allowBooking,
          quotedPrice: allowBooking ? quotedPrice ?? undefined : undefined,
          quotedDurationMinutes: allowBooking ? quotedDuration ?? undefined : undefined,
        },
      });
      onToast({ type: "success", message: "نتیجه مشاوره ذخیره شد." });
    } catch (err) {
      setError(getApiErrorMessage(err, "ذخیره نتیجه ناموفق بود."));
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-[16px] bg-background-secondary px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-foreground">جلسه مشاوره</p>
          <p className="text-xs text-foreground-muted">{STATUS_FA[record.status] ?? record.status}</p>
        </div>
        <p className="text-left text-xs text-foreground-muted">متخصص: {record.specialistName || "—"}</p>
      </div>

      <p className="text-sm text-foreground">
        <span className="text-xs text-foreground-muted">یادداشت مشتری · </span>
        {record.customerNote?.trim() || "یادداشتی ثبت نشده."}
      </p>
      {record.targetServiceName ? (
        <p className="text-sm text-foreground">
          <span className="text-xs text-foreground-muted">خدمت هدف · </span>
          {record.targetServiceName}
        </p>
      ) : null}
      <p className="text-xs text-foreground-muted">
        {record.quoteDeclined ? "مشتری پیشنهاد قیمت را رد کرده است." : record.releaseExpiresAt
          ? `مجوز رزرو تا ${formatSalonDateTime(record.releaseExpiresAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`
          : "مجوز رزرو فعالی نیست."}
      </p>
      {record.outcomeRecordedAt ? (
        <p className="text-xs text-foreground-muted">
          آخرین نتیجه: {record.outcomeRecordedByName || "ثبت‌کننده نامشخص"} ·{" "}
          {formatSalonDateTime(record.outcomeRecordedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
        </p>
      ) : null}

      {writable ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs text-foreground-muted">
            نتیجه
            <textarea
              value={outcomeNote}
              onChange={(e) => setOutcomeNote(e.target.value)}
              rows={3}
              maxLength={2000}
              className="w-full rounded-[12px] border border-input-border bg-input p-3 text-sm text-foreground focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-foreground-muted">
            توصیه
            <textarea
              value={recommendation}
              onChange={(e) => setRecommendation(e.target.value)}
              rows={2}
              maxLength={2000}
              className="w-full rounded-[12px] border border-input-border bg-input p-3 text-sm text-foreground focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={needsFollowUp} onChange={(e) => setNeedsFollowUp(e.target.checked)} />
            نیاز به پیگیری
          </label>
          {record.targetOfferingPublicId ? (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={allowBooking} onChange={(e) => setAllowBooking(e.target.checked)} />
              مجوز رزرو خدمت هدف (سی روز، یک‌بار)
            </label>
          ) : null}
          {allowBooking && record.targetOfferingPublicId ? <>
            <MoneyInput placeholder="مبلغ قطعی پیشنهادی" aria-label="مبلغ قطعی پیشنهادی" value={quotedPrice} onValueChange={setQuotedPrice} />
            <DurationPicker label="مدت قطعی پیشنهادی" optional value={quotedDuration} onChange={setQuotedDuration} />
          </> : null}
          {error ? <p className="text-xs text-error">{error}</p> : null}
          <Button type="button" size="sm" className="self-start rounded-[12px]" isLoading={save.isPending} onClick={() => void submit()}>
            ذخیره نتیجه
          </Button>
        </div>
      ) : (
        <p className="text-xs text-foreground-muted">نتیجه بعد از انجام جلسه ثبت می‌شود.</p>
      )}
    </section>
  );
}
