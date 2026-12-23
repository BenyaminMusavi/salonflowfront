"use client";

import type { BookingTermsPreview } from "@/services/domains/booking/types/booking.type";
import { formatPercent } from "@/shared/utils/percent";
import { formatToman } from "@/shared/utils/salonDisplay";
import { formatSalonDate, ymdToDate } from "@/shared/utils/salonTime";

function formatFaDate(date: string) {
  try {
    return formatSalonDate(ymdToDate(date), {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  } catch {
    return date;
  }
}

function formatTime(time: string) {
  return time.length >= 5 ? time.slice(0, 5) : time;
}

interface BookConfirmStepProps {
  salonName: string;
  branchName: string;
  date: string | null;
  slotTime: string | null;
  slotEndTime: string | null;
  staffLabel: string;
  /** Small tag next to the staff name, e.g. «اولین نوبت». */
  staffTag?: string | null;
  serviceNames?: string[];
  terms?: BookingTermsPreview | null;
  termsLoading?: boolean;
  notes: string;
  onNotesChange: (value: string) => void;
  isLoggedIn: boolean;
}

function ReviewRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <span className="shrink-0 text-sm text-foreground-muted">{label}</span>
      <span className="text-end text-sm font-medium text-foreground">
        {value}
      </span>
    </div>
  );
}

export default function BookConfirmStep({
  salonName,
  branchName,
  date,
  slotTime,
  slotEndTime,
  staffLabel,
  staffTag,
  serviceNames,
  terms,
  termsLoading,
  notes,
  onNotesChange,
  isLoggedIn,
}: BookConfirmStepProps) {
  const timeLabel =
    slotTime != null
      ? `${formatTime(slotTime)}${
          slotEndTime ? ` تا ${formatTime(slotEndTime)}` : ""
        }`
      : "—";

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-base font-bold text-foreground">تأیید رزرو</h2>

      <div className="rounded-[24px] bg-surface px-4 py-2 divide-y divide-border">
        <ReviewRow label="سالن" value={salonName} />
        <ReviewRow label="شعبه" value={branchName || "—"} />
        {!!serviceNames?.length && (
          <ReviewRow label="خدمات" value={serviceNames.join("، ")} />
        )}
        <ReviewRow
          label="تاریخ"
          value={date ? formatFaDate(date) : "—"}
        />
        <ReviewRow label="ساعت" value={timeLabel} />
        <ReviewRow
          label="پرسنل"
          value={
            <span className="inline-flex flex-wrap items-center justify-end gap-1.5">
              {staffTag ? (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {staffTag}
                </span>
              ) : null}
              <span>{staffLabel || "—"}</span>
            </span>
          }
        />
      </div>

      {termsLoading ? (
        <p role="status" className="text-sm text-foreground-muted">در حال دریافت شرایط رزرو…</p>
      ) : terms ? (
        <div className="grid gap-3 rounded-3xl bg-surface p-5">
          {(terms.services ?? []).map((line, index) => (
            <div key={line.startTime + index} className="rounded-2xl bg-surface-hover px-3 py-2 text-sm">
              <ReviewRow label={line.serviceName || "خدمت"} value={line.isPricePending && line.estimatedMaximum != null
                ? `برآورد ${formatToman(line.price)} تا ${formatToman(line.estimatedMaximum)} تومان`
                : formatToman(line.price) + " تومان"} />
              {line.policyTitle && <p className="font-semibold">{line.policyTitle}</p>}
              <ul className="grid gap-1 text-xs text-foreground-muted">
                {line.deposit > 0 && <li>بیعانهٔ این خدمت {formatToman(line.deposit)} تومان</li>}
                {(line.isPricePending || !line.cancellationTiers?.length) && <li>لغو بدون جریمه</li>}
                {(!line.isPricePending ? line.cancellationTiers ?? [] : []).map((tier) => (
                  <li key={tier.hoursBefore}>لغو کمتر از {tier.hoursBefore} ساعت مانده به نوبت، {formatPercent(tier.penaltyPercent)} از بیعانه</li>
                ))}
                {!line.isPricePending && line.lateCancellationPenalty > 0 && <li>جریمهٔ لغو در زمان نوبت {formatToman(line.lateCancellationPenalty)} تومان</li>}
                {line.isPricePending ? <li>سالن مبلغ نهایی را برای تأیید شما می‌فرستد. اگر مبلغ را نپذیرید، می‌توانید بدون جریمه لغو کنید.</li>
                  : <li>جریمهٔ مراجعه‌نکردن {formatToman(line.noShowPenalty)} تومان</li>}
                {line.graceMinutes > 0 && <li>مهلت مراجعه پس از شروع نوبت {line.graceMinutes} دقیقه</li>}
              </ul>
            </div>
          ))}
          <ReviewRow label={terms.services?.some((line) => line.isPricePending) ? "جمع بر پایه کف برآورد" : "جمع کل"} value={formatToman(terms.totalPrice) + " تومان"} />
          <ReviewRow label="بیعانه" value={formatToman(terms.totalDeposit) + " تومان"} />
          {terms.repeatNoShowDepositRequired && (
            <p className="text-sm text-foreground-muted">برای این رزرو به‌دلیل سابقهٔ مراجعه‌نکردن، بیعانه لازم است.</p>
          )}
        </div>
      ) : null}

      <label className="flex flex-col gap-2 text-sm">
        <span className="text-foreground-muted">یادداشت (اختیاری)</span>
        <textarea
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          rows={3}
          maxLength={1000}
          className="rounded-2xl border border-input-border bg-input px-4 py-3 text-foreground outline-none placeholder:text-input-placeholder"
          placeholder="توضیحات برای سالن…"
        />
      </label>

      {!isLoggedIn ? (
        <p className="text-xs text-foreground-muted">
          برای ثبت نهایی باید وارد حساب کاربری شوید.
        </p>
      ) : null}
    </section>
  );
}
