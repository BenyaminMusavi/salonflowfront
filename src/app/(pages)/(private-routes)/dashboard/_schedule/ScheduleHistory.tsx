"use client";

import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import staffService from "@/services/domains/staff/staff.service";
import { SCHEDULE_HISTORY_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { Button } from "@/shared/components/primitives/button/Button";
import { formatSalonDate, formatSalonDateTime, ymdToDate } from "@/shared/utils/salonTime";
import { WEEK_DAYS, hhmm } from "./scheduleUtils";

const actions: Record<number, string> = { 1: "ثبت", 2: "ویرایش", 3: "لغو", 4: "تأیید", 5: "رد" };
const targets: Record<string, string> = {
  WorkingSchedules: "برنامه هفتگی پرسنل",
  SpecialSchedules: "برنامه روز خاص",
  StaffTimeBlocks: "محدودیت زمانی",
  Salons: "تنظیمات برنامه سالن",
};
const labels: Record<string, string> = {
  DayOfWeek: "روز هفته",
  IsOffDay: "تعطیل",
  StartTime: "شروع",
  EndTime: "پایان",
  BreakStart: "شروع استراحت",
  BreakEnd: "پایان استراحت",
  WorkingRangesJson: "بازه‌های کاری",
  IsManagedBySalon: "مدیریت توسط سالن",
  Date: "تاریخ",
  Note: "یادداشت",
  StartUtc: "شروع",
  EndUtc: "پایان",
  Status: "وضعیت",
  WeeklyHoursJson: "برنامه کاری سالن",
  RequiresHourlyLeaveApproval: "نیاز به تأیید مرخصی",
};

type StoredRange = { Start: string; End: string; EndsNextDay?: boolean };
type StoredDay = { DayOfWeek: number; IsOff: boolean; Ranges: StoredRange[] };
type StoredOverride = { Date: string; Ranges: StoredRange[] };
const rangeLabel = (range: StoredRange) =>
  `${hhmm(range.Start)} تا ${hhmm(range.End)}${range.EndsNextDay ? " روز بعد" : ""}`;

function snapshot(value: string | null): Record<string, unknown> {
  try {
    return value ? JSON.parse(value) as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function display(field: string, value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (field === "Status") return ["تأییدشده", "در انتظار تأیید", "ردشده"][Number(value)] ?? "—";
  if (field === "DayOfWeek") return WEEK_DAYS[(Number(value) + 1) % 7]?.label ?? "—";
  if (typeof value !== "string") return String(value);
  if (field === "StartUtc" || field === "EndUtc") return formatSalonDateTime(value.endsWith("Z") ? value : `${value}Z`);
  if (field === "Date") return formatSalonDate(ymdToDate(value));
  if (field.endsWith("Time") || field.startsWith("Break")) return hhmm(value);
  if (field === "WorkingRangesJson" || field === "WeeklyHoursJson") {
    try {
      if (field === "WorkingRangesJson") return (JSON.parse(value) as StoredRange[]).map(rangeLabel).join("، ");
      const stored = JSON.parse(value) as StoredDay[] | { Days: StoredDay[]; Overrides: StoredOverride[] };
      const days = Array.isArray(stored) ? stored : stored.Days;
      const temporary = Array.isArray(stored) ? [] : stored.Overrides;
      return [
        ...days.map((day) =>
          `${WEEK_DAYS[day.DayOfWeek]?.label} · ${day.IsOff ? "تعطیل" : day.Ranges.map(rangeLabel).join("، ")}`
        ),
        ...temporary.map((day) =>
          `${formatSalonDate(ymdToDate(day.Date))} · ${day.Ranges.map(rangeLabel).join("، ")}`
        ),
      ].join(" | ");
    } catch {
      return "—";
    }
  }
  return value;
}

export function ScheduleHistory() {
  const salonId = useSalonContextStore((state) => state.salonId);
  const [open, setOpen] = useState(false);
  const history = useInfiniteQuery({
    queryKey: [SCHEDULE_HISTORY_QUERY_KEY, salonId],
    queryFn: ({ pageParam }) => staffService.getScheduleHistory(pageParam ?? undefined),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.data?.nextBeforeId ?? undefined,
    enabled: !!salonId && open,
  });
  const entries = history.data?.pages.flatMap((page) => page.data?.entries ?? []) ?? [];

  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)} className="rounded-[16px] bg-background-secondary px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold">تاریخچه تغییرات تقویم</summary>
      {history.isLoading && <p className="pt-3 text-xs text-foreground-muted">در حال دریافت تاریخچه…</p>}
      {history.isError && <p className="pt-3 text-xs text-error">دریافت تاریخچه ناموفق بود.</p>}
      {history.isSuccess && entries.length === 0 && <p className="pt-3 text-xs text-foreground-muted">تغییری ثبت نشده است.</p>}
      {entries.map((entry) => {
        const before = snapshot(entry.before);
        const after = snapshot(entry.after);
        const fields = Object.keys(labels).filter((field) => before[field] !== after[field]);
        const target = entry.target === "StaffTimeBlocks"
          ? (after.SalonId ?? before.SalonId) ? "تعطیلی سالن" : "مرخصی یا مسدودسازی پرسنل"
          : targets[entry.target] ?? "برنامه کاری";
        return (
          <details key={entry.id} className="mt-2 rounded-[12px] border border-border px-3 py-2">
            <summary className="cursor-pointer text-sm">
              {actions[entry.action]} · {target}{entry.staffName ? ` · ${entry.staffName}` : ""}
              <span className="ms-2 text-xs text-foreground-muted">
                {formatSalonDateTime(entry.actionAt)} · {entry.actorName || `کاربر ${entry.actionBy}`}
              </span>
            </summary>
            <dl className="mt-2 space-y-2 text-xs">
              {fields.map((field) => (
                <div key={field}>
                  <dt className="font-semibold">{labels[field]}</dt>
                  {entry.before && <dd>قبل از تغییر · {display(field, before[field])}</dd>}
                  {entry.after && <dd>بعد از تغییر · {display(field, after[field])}</dd>}
                </div>
              ))}
            </dl>
          </details>
        );
      })}
      {history.hasNextPage && (
        <Button type="button" variant="outline" className="mt-3" isLoading={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}>تغییرات قدیمی‌تر</Button>
      )}
    </details>
  );
}