"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import staffService from "@/services/domains/staff/staff.service";
import { getScheduleQueryScope, invalidateScheduleQueries, SALON_HOURS_OVERRIDES_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";
import type { ISalonHoursOverrideRequest, IScheduleConflict, ITimeRange } from "@/services/domains/staff/types/staff.type";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { Button } from "@/shared/components/primitives/button/Button";
import { confirmNavigation, useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { addDaysYmd, salonTodayYmd, ymdToDate } from "@/shared/utils/salonTime";
import { DashboardDateField, formatJalaliDayLabel } from "../_components/DashboardDateField";
import type { DashboardToastState } from "../_components/DashboardToast";
import { WorkRangesFields } from "./WorkRangesFields";
import { ScheduleConflicts } from "./WeeklyScheduleEditor";
import { formatWorkRanges, readWorkRanges, scheduleErrorConflicts, scheduleErrorMessage, validateWorkRanges, workRangesToApi } from "./scheduleUtils";

type Draft = { from: string; to: string; ranges: ITimeRange[]; restoreWeekly: boolean };

export function SalonHoursOverrideEditor({ onToast }: { onToast: (toast: DashboardToastState) => void }) {
  const salonId = useSalonContextStore((state) => state.salonId);
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [initialDraft, setInitialDraft] = useState<Draft | null>(null);
  const [conflicts, setConflicts] = useState<IScheduleConflict[]>([]);
  const [saving, setSaving] = useState(false);
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(initialDraft);
  useUnsavedChanges(dirty);
  const today = salonTodayYmd();
  const query = useQuery({
    queryKey: [SALON_HOURS_OVERRIDES_QUERY_KEY, salonId],
    queryFn: () => staffService.listSalonHoursOverrides(),
    enabled: !!salonId,
  });
  const to = draft?.to || draft?.from;
  const error = draft && (
    !draft.from || draft.from <= today ? "تاریخ شروع باید بعد از امروز باشد."
      : draft.to && draft.to < draft.from ? "تاریخ پایان نباید قبل از شروع باشد."
      : to && (ymdToDate(to).getTime() - ymdToDate(draft.from).getTime()) / 86_400_000 >= 62
        ? "حداکثر ۶۲ روز در یک بار قابل تغییر است."
        : !draft.restoreWeekly && validateWorkRanges({ working: true, ranges: draft.ranges })
  );

  function updateDraft(next: Draft | null) {
    setConflicts([]);
    setDraft(next);
  }

  function open(next: Draft | null) {
    setInitialDraft(next);
    updateDraft(next);
  }

  function requestOpen(next: Draft | null) {
    if (confirmNavigation(dirty)) open(next);
  }

  async function save() {
    if (!draft || !to || error || saving) return;
    const scope = getScheduleQueryScope();
    const body: ISalonHoursOverrideRequest = {
      from: draft.from,
      to,
      restoreWeekly: draft.restoreWeekly,
      ranges: draft.restoreWeekly ? null : workRangesToApi({ working: true, ranges: draft.ranges }),
    };
    setSaving(true);
    setConflicts([]);
    try {
      const preview = await staffService.previewSalonHoursOverride(body);
      if (preview.data?.length) {
        setConflicts(preview.data);
        return;
      }
      if (getScheduleQueryScope().salonId !== scope.salonId) return;
      await staffService.saveSalonHoursOverride(body);
      await invalidateScheduleQueries(client, scope.salonId, scope.salonPublicId);
      open(null);
      onToast({ type: "success", message: draft.restoreWeekly ? "برنامه عادی سالن بازگردانده شد." : "ساعات موقت سالن ذخیره شد." });
    } catch (err) {
      setConflicts(scheduleErrorConflicts(err));
      onToast({ type: "error", message: scheduleErrorMessage(err, "ذخیره ساعات موقت سالن ناموفق بود.") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-background-secondary p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">ساعات کاری موقت سالن</h2>
        <Button type="button" variant="outline" disabled={saving} onClick={() => requestOpen({
          from: addDaysYmd(today, 1), to: "", ranges: [{ start: "10:00", end: "14:00" }], restoreWeekly: false,
        })}>افزودن ساعات موقت</Button>
      </div>
      {query.isError && <p role="alert" className="text-sm text-error">دریافت ساعات موقت سالن ناموفق بود.</p>}
      {query.data?.data?.map((day) => {
        const ranges = readWorkRanges(day.ranges);
        const edit = (restoreWeekly: boolean) => requestOpen({ from: day.date, to: "", ranges, restoreWeekly });
        return (
          <div key={day.date} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{formatJalaliDayLabel(day.date)} · {formatWorkRanges({ working: true, ranges })}</span>
            {day.date > today && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={saving} onClick={() => edit(false)}>ویرایش</Button>
                <Button type="button" variant="outline" disabled={saving} onClick={() => edit(true)}>بازگرداندن برنامه عادی</Button>
              </div>
            )}
          </div>
        );
      })}
      {draft && (
        <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <fieldset className="flex flex-col gap-3" disabled={saving}>
            <div className="grid gap-2 sm:grid-cols-2">
              <DashboardDateField name="salon-override-from" label="تاریخ شروع" value={draft.from}
                onChange={(from) => updateDraft({ ...draft, from })} />
              <DashboardDateField name="salon-override-to" label="تاریخ پایان (اختیاری)" value={draft.to}
                onChange={(end) => updateDraft({ ...draft, to: end })} />
            </div>
            {!draft.restoreWeekly && <WorkRangesFields ranges={draft.ranges} onChange={(ranges) => updateDraft({ ...draft, ranges })} />}
          </fieldset>
          {error && <p role="alert" className="text-sm text-error">{error}</p>}
          <ScheduleConflicts title="نوبت‌های متداخل" conflicts={conflicts} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving || !!error}>{draft.restoreWeekly ? "تأیید بازگشت به برنامه عادی" : "ذخیره ساعات موقت"}</Button>
            <Button type="button" variant="outline" disabled={saving} onClick={() => requestOpen(null)}>انصراف</Button>
          </div>
        </form>
      )}
    </section>
  );
}
