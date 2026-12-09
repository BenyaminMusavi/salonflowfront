"use client";

import { confirmNavigation, useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";

import { useState } from "react";
import { CaretLeftIcon, PlusIcon } from "@phosphor-icons/react";
import BottomSheet from "@/shared/components/composites/bottom-sheet/BottomSheet";
import { Button } from "@/shared/components/primitives/button/Button";
import { Input } from "@/shared/components/primitives/input/Input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/primitives/dialog/Dialog";
import {
  useMutateSpecialSchedules,
  useQuerySpecialSchedules,
} from "@/services/domains/special-schedules/hooks";
import specialSchedulesService from "@/services/domains/special-schedules/special-schedules.service";
import type { ISpecialSchedule } from "@/services/domains/special-schedules/types/special-schedules.type";
import staffService from "@/services/domains/staff/staff.service";
import { useMutateStaff } from "@/services/domains/staff/hooks";
import type { IScheduleConflict, IScheduleExceptionRequest, ITimeRange } from "@/services/domains/staff/types/staff.type";
import { APP_LOCALE } from "@/shared/utils/locale";
import { formatSalonDate, salonTodayYmd, ymdToDate } from "@/shared/utils/salonTime";
import { cn } from "@/shared/utils/className";
import { DashboardDateField } from "../_components/DashboardDateField";
import { WorkRangesFields } from "./WorkRangesFields";
import type { DashboardToastState } from "../_components/DashboardToast";
import { dashboardQuietButtonClass } from "../_components/buttonClasses";
import { formatWorkRanges, readWorkRanges, scheduleErrorConflicts, scheduleErrorMessage, validateWorkRanges, workRangesToApi } from "./scheduleUtils";
import { HourlyLeaveEditor } from "./HourlyLeaveEditor";
import { ScheduleConflicts } from "./WeeklyScheduleEditor";

/** Longest leave / special-hours range the backend takes in one request. */
const MAX_RANGE_DAYS = 62;

const chip = (active: boolean) =>
  cn(
    "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
    active ? "bg-primary text-primary-foreground" : "bg-surface-hover text-foreground-muted"
  );

function dateLabel(ymd: string): string {
  try {
    return formatSalonDate(ymdToDate(ymd), { weekday: "long", day: "numeric", month: "long" });
  } catch {
    return ymd;
  }
}

type Draft = {
  id: number | null;
  from: string;
  to: string;
  isOffDay: boolean;
  ranges: ITimeRange[];
  note: string;
};

const emptyDraft = (): Draft => ({
  id: null,
  from: salonTodayYmd(),
  to: "",
  isOffDay: true,
  ranges: [{ start: "10:00", end: "14:00" }],
  note: "",
});

/** Upcoming exceptions to the weekly schedule: leave (one day or a range) or different hours. */
export function SpecialDaysEditor({
  staffMemberId,
  staffPublicId,
  onToast,
}: {
  staffMemberId: number;
  staffPublicId: string;
  onToast: (t: DashboardToastState) => void;
}) {
  const staff = useMutateStaff();
  const [conflicts, setConflicts] = useState<IScheduleConflict[]>([]);
  const today = salonTodayYmd();
  const query = useQuerySpecialSchedules(staffMemberId, { from: today });
  const mutations = useMutateSpecialSchedules();
  const items = [...(query.data?.data ?? [])]
    .filter((x) => x.date.slice(0, 10) >= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  const [draft, setDraft] = useState<Draft | null>(null);
  const [initialDraft, setInitialDraft] = useState<Draft | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(initialDraft);
  useUnsavedChanges(dirty);

  const openDraft = (next: Draft) => {
    setInitialDraft(next);
    setDraft(next);
  };

  const draftError =
    (draft && validateWorkRanges({ working: !draft.isOffDay, ranges: draft.ranges })) ||
    (draft && draft.to && draft.to < draft.from
        ? "تاریخ پایان باید بعد از شروع باشد."
        : draft && draft.to && (ymdToDate(draft.to).getTime() - ymdToDate(draft.from).getTime()) / 86_400_000 >= MAX_RANGE_DAYS
          ? `حداکثر ${MAX_RANGE_DAYS.toLocaleString(APP_LOCALE)} روز در یک بار.`
          : null);

  const openItem = (item: ISpecialSchedule) =>
    openDraft({
      id: item.id,
      from: item.date.slice(0, 10),
      to: "",
      isOffDay: item.isOffDay,
      ranges: readWorkRanges(item.ranges, item.startTime, item.endTime, item.breakStart, item.breakEnd),
      note: item.note ?? "",
    });

  const save = async () => {
    if (!draft || draftError) return;
    setSaving(true);
    setConflicts([]);
    const body = (date: string) => ({
      staffMemberId,
      date,
      isOffDay: draft.isOffDay,
      ranges: workRangesToApi({ working: !draft.isOffDay, ranges: draft.ranges }),
      note: draft.note.trim() || null,
    });
    try {
      if (draft.id != null) {
        const request = body(draft.from);
        const preview = await specialSchedulesService.previewUpdate(draft.id, request);
        const affected = preview.data?.affectedAppointments ?? [];
        if (affected.length > 0) {
          setConflicts(affected);
          return;
        }
        await mutations.update.mutateAsync({ id: draft.id, body: request });
        onToast({ type: "success", message: "روز خاص ذخیره شد." });
      } else {
        const request: IScheduleExceptionRequest = {
          from: draft.from,
          to: draft.to || draft.from,
          type: draft.isOffDay ? "off" : "hours",
          ranges: workRangesToApi({ working: !draft.isOffDay, ranges: draft.ranges }),
          note: draft.note.trim() || null,
        };
        const preview = await staffService.previewException(staffPublicId, request);
        const affected = preview.data?.affectedAppointments ?? [];
        if (affected.length > 0) {
          setConflicts(affected);
          return;
        }
        await staff.addException.mutateAsync({ publicId: staffPublicId, body: request });
        onToast({ type: "success", message: "روز خاص ثبت شد." });
      }
      setDraft(null);
    } catch (err) {
      setConflicts(scheduleErrorConflicts(err));
      onToast({ type: "error", message: scheduleErrorMessage(err, "ذخیره‌ی روز خاص ناموفق بود.") });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (deleteId == null || saving) return;
    setSaving(true);
    setConflicts([]);
    try {
      const preview = await specialSchedulesService.previewDelete(deleteId);
      const affected = preview.data?.affectedAppointments ?? [];
      if (affected.length > 0) {
        setConflicts(affected);
        return;
      }
      await mutations.remove.mutateAsync(deleteId);
      onToast({ type: "success", message: "روز خاص حذف شد." });
      setDeleteId(null);
      setDraft(null);
    } catch (err) {
      setConflicts(scheduleErrorConflicts(err));
      onToast({ type: "error", message: scheduleErrorMessage(err, "حذف ناموفق بود.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-semibold text-foreground-muted">روزهای خاص و مرخصی</h2>
        <button
          type="button"
          onClick={() => openDraft(emptyDraft())}
          className="flex items-center gap-1 text-xs font-semibold text-primary"
        >
          <PlusIcon size={14} weight="bold" />
          افزودن
        </button>
      </div>
      {items.length === 0 ? (
        <p className="rounded-[16px] bg-background-secondary px-4 py-4 text-xs text-foreground-muted">
          روز خاصی در پیش نیست. مرخصی یا ساعت متفاوت یک روز را از «افزودن» ثبت کنید.
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openItem(item)}
              className="flex items-center gap-3 px-4 py-3 text-right hover:bg-surface-hover"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">
                  {dateLabel(item.date.slice(0, 10))}
                </span>
                <span className="block truncate text-xs text-foreground-muted">
                  {item.isOffDay
                    ? "تعطیل"
                    : formatWorkRanges({ working: true, ranges: readWorkRanges(item.ranges, item.startTime, item.endTime, item.breakStart, item.breakEnd) })}
                  {item.note ? ` · ${item.note}` : ""}
                </span>
              </span>
              <CaretLeftIcon size={16} className="shrink-0 text-foreground-muted" />
            </button>
          ))}
        </div>
      )}

      <BottomSheet open={!!draft} onClose={() => {
        if (saving || (dirty && !confirmNavigation())) return;
        setDraft(null);
        setConflicts([]);
      }}>
        {draft ? (
          <div className="flex flex-col gap-4">
            <h3 className="text-base font-bold text-foreground">
              {draft.id != null ? "ویرایش روز خاص" : "روز خاص"}
            </h3>
            <div className="flex gap-2">
              <button type="button" className={chip(draft.isOffDay)} onClick={() => setDraft({ ...draft, isOffDay: true })}>
                تعطیل / مرخصی
              </button>
              <button type="button" className={chip(!draft.isOffDay)} onClick={() => setDraft({ ...draft, isOffDay: false })}>
                ساعت متفاوت
              </button>
            </div>
            {draft.id == null ? (
              <DashboardDateField
                name="special-from"
                label="از تاریخ"
                value={draft.from}
                onChange={(from) => from && setDraft({ ...draft, from })}
              />
            ) : (
              <p className="text-sm text-foreground">تاریخ {formatSalonDate(ymdToDate(draft.from))}</p>
            )}
            {draft.id == null ? (
              <DashboardDateField
                name="special-to"
                label="تا تاریخ (برای چند روز، اختیاری)"
                value={draft.to}
                onChange={(to) => setDraft({ ...draft, to })}
              />
            ) : null}
            {!draft.isOffDay && (
              <WorkRangesFields ranges={draft.ranges} onChange={(ranges) => setDraft({ ...draft, ranges })} />
            )}
            <Input
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              placeholder="یادداشت (اختیاری)"
              className="rounded-[12px]"
            />
            <ScheduleConflicts conflicts={conflicts} title="ابتدا این نوبت‌های متداخل را تعیین تکلیف کنید." />
            {draftError ? <p className="text-xs text-error">{draftError}</p> : null}
            <Button
              type="button"
              className="w-full rounded-[12px]"
              disabled={!!draftError}
              isLoading={saving}
              onClick={() => void save()}
            >
              ذخیره
            </Button>
            {draft.id != null ? (
              <button
                type="button"
                onClick={() => { setConflicts([]); setDeleteId(draft.id); }}
                className="text-sm font-semibold text-error"
              >
                حذف این روز خاص
              </button>
            ) : null}
          </div>
        ) : null}
      </BottomSheet>

      <Dialog open={deleteId != null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>حذف روز خاص؟</DialogTitle>
            <DialogDescription>برنامه‌ی این روز به برنامه‌ی هفتگی برمی‌گردد.</DialogDescription>
          </DialogHeader>
          <ScheduleConflicts conflicts={conflicts} title="ابتدا این نوبت‌های متداخل را تعیین تکلیف کنید." />
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" className={dashboardQuietButtonClass} onClick={() => setDeleteId(null)}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-error hover:bg-error-background"
              isLoading={saving}
              onClick={() => void confirmDelete()}
            >
              حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <HourlyLeaveEditor staffPublicId={staffPublicId} onToast={onToast} />
    </section>
  );
}
