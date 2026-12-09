"use client";

import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RouteAddress } from "@/shared/data/routeAddress";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getScheduleQueryScope, invalidateScheduleQueries, SALON_WEEKLY_HOURS_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import BottomSheet from "@/shared/components/composites/bottom-sheet/BottomSheet";
import { Button } from "@/shared/components/primitives/button/Button";
import { Switch } from "@/shared/components/primitives/switch/Switch";
import staffService from "@/services/domains/staff/staff.service";
import { useQueryWorkingSchedules } from "@/services/domains/working-schedules/hooks";
import type { IWorkingSchedule } from "@/services/domains/working-schedules/types/working-schedules.type";
import { useMutateStaff } from "@/services/domains/staff/hooks";
import type { IScheduleConflict, IWeeklyDay } from "@/services/domains/staff/types/staff.type";
import { APP_LOCALE } from "@/shared/utils/locale";
import { formatSalonDateTime } from "@/shared/utils/salonTime";
import { cn } from "@/shared/utils/className";
import { WorkRangesFields } from "./WorkRangesFields";
import type { DashboardToastState } from "../_components/DashboardToast";
import {
  WEEK_DAYS,
  workRangesToApi,
  formatWorkRanges,
  readWorkRanges,
  scheduleErrorConflicts,
  scheduleErrorMessage,
  validateWorkRanges,
  type IRangeDayHours,
} from "./scheduleUtils";

const OFF: IRangeDayHours = { working: false, ranges: readWorkRanges() };

function fromServer(row: IWorkingSchedule | undefined): IRangeDayHours {
  if (!row || row.isOffDay) return OFF;
  return { working: true, ranges: readWorkRanges(row.ranges, row.startTime, row.endTime, row.breakStart, row.breakEnd) };
}

function fromSalonDay(day: IWeeklyDay | undefined): IRangeDayHours {
  return !day || day.isOff ? OFF : { working: true, ranges: readWorkRanges(day.ranges) };
}

const same = (a: IRangeDayHours, b: IRangeDayHours) =>
  a.working === b.working && (!a.working || (
    a.ranges.length === b.ranges.length
    && a.ranges.every((range, i) => range.start === b.ranges[i].start && range.end === b.ranges[i].end
      && !!range.endsNextDay === !!b.ranges[i].endsNextDay)
  ));

/** Appointments the new hours leave outside the shift — reported, never cancelled. */
export function ScheduleConflicts({ conflicts, title }: { conflicts: IScheduleConflict[]; title: string }) {
  const salonPublicId = useSalonContextStore((state) => state.salonPublicId);
  if (conflicts.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5 rounded-[16px] border border-warning/40 bg-background-secondary px-4 py-3">
      <p className="text-xs font-semibold text-warning">
        {conflicts.length.toLocaleString(APP_LOCALE)} {title}
      </p>
      <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto text-xs text-foreground-muted">
        {conflicts.map((c) => (
          <li key={`${c.appointmentPublicId}-${c.startTime}-${c.endTime}`}>
            {c.customerName || "مشتری"} ·{" "}
            {formatSalonDateTime(c.startTime, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} ·{" "}
            <Link className="font-semibold text-primary underline" target="_blank" rel="noopener noreferrer"
              href={`${RouteAddress.DASHBOARD.SCHEDULE_APPOINTMENT(c.appointmentPublicId)}${salonPublicId ? `?salon=${encodeURIComponent(salonPublicId)}` : ""}`}>
              جزئیات و تعیین تکلیف (زبانه جدید)
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-foreground-muted">پس از تعیین تکلیف نوبت‌ها، به همین فرم برگردید و دوباره ذخیره را بزنید.</p>
    </div>
  );
}

/**
 * One person's working week: a switch and hours per day, edited in a small sheet, saved
 * together in one `PUT /api/staff/{publicId}/schedule/weekly` (a break = a split shift).
 */
export function WeeklyScheduleEditor({
  staffMemberId,
  staffPublicId,
  onToast,
}: {
  staffMemberId?: number;
  staffPublicId?: string;
  onToast: (t: DashboardToastState) => void;
}) {
  const query = useQueryWorkingSchedules(staffMemberId);
  const isSalon = !staffPublicId;
  const salonId = useSalonContextStore((state) => state.salonId);
  const client = useQueryClient();
  const salonQuery = useQuery({
    queryKey: [SALON_WEEKLY_HOURS_QUERY_KEY, salonId],
    queryFn: () => staffService.getSalonWeeklyHours(),
    enabled: isSalon && !!salonId,
  });
  const staff = useMutateStaff();
  const [conflicts, setConflicts] = useState<IScheduleConflict[]>([]);
  const rows = query.data?.data;

  const serverDays = useMemo(() => {
    const byDay = new Map<number, IWorkingSchedule[]>();
    for (const row of rows ?? []) byDay.set(row.dayOfWeek, [...(byDay.get(row.dayOfWeek) ?? []), row]);
    return WEEK_DAYS.map((d) => isSalon
      ? fromSalonDay(salonQuery.data?.data?.days.find((day) => day.dayOfWeek === d.value))
      : fromServer(byDay.get(d.value)?.[0]));
  }, [isSalon, rows, salonQuery.data]);

  const [days, setDays] = useState<IRangeDayHours[]>(() => WEEK_DAYS.map(() => ({ ...OFF })));
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<IRangeDayHours>(OFF);
  const [saving, setSaving] = useState(false);

  // Reload from the server whenever it changes (after a save, or for another person).
  useEffect(() => {
    setDays(serverDays);
  }, [serverDays]);

  const dirty = days.some((d, i) => !same(d, serverDays[i]));
  useUnsavedChanges(dirty);
  const draftError = validateWorkRanges(draft);

  const openDay = (i: number) => {
    setDraft({ ...days[i], working: true });
    setEditing(i);
  };

  const applyDraft = (toAllWorking: boolean) => {
    if (editing == null || draftError) return;
    setDays((prev) =>
      prev.map((d, i) => (i === editing || (toAllWorking && d.working) ? { ...draft, working: true } : d))
    );
    setEditing(null);
  };

  const save = async () => {
    setSaving(true);
    try {
      const request = {
        publicId: staffPublicId,
        days: WEEK_DAYS.map((d, i) => ({
          dayOfWeek: d.value,
          isOff: !days[i].working,
          ranges: workRangesToApi(days[i]),
        })),
      };
      const scope = getScheduleQueryScope();
      const preview = staffPublicId
        ? await staffService.previewWeekly(staffPublicId, request.days)
        : await staffService.previewSalonWeeklyHours(request.days);
      const conflicts = preview.data ?? [];
      setConflicts(conflicts);
      if (conflicts.length > 0) return;

      if (staffPublicId) {
        await staff.saveWeekly.mutateAsync({ publicId: staffPublicId, days: request.days });
      } else {
        await staffService.saveSalonWeeklyHours(request.days);
        await invalidateScheduleQueries(client, scope.salonId, scope.salonPublicId);
      }
      onToast({ type: "success", message: "برنامه‌ی هفتگی ذخیره شد." });
    } catch (err) {
      setConflicts(scheduleErrorConflicts(err));
      onToast({ type: "error", message: scheduleErrorMessage(err, "ذخیره‌ی برنامه ناموفق بود.") });
    } finally {
      setSaving(false);
    }
  };

  if (isSalon ? salonQuery.isLoading : query.isLoading) {
    return <div className="h-64 animate-pulse rounded-[16px] bg-background-secondary" />;
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-xs font-semibold text-foreground-muted">{isSalon ? "ساعات کاری سالن" : "هفته‌ی کاری"}</h2>
      {isSalon && salonQuery.isError && <p className="text-xs text-error">دریافت ساعات کاری سالن ناموفق بود.</p>}
      {isSalon && salonQuery.data?.data?.isConfigured === false && (
        <p className="text-xs text-foreground-muted">تا پیش از اولین ذخیره، زمان رزرو بر اساس برنامه پرسنل تعیین می‌شود.</p>
      )}
      <ScheduleConflicts conflicts={conflicts} title="نوبت با ساعت پیشنهادی تداخل دارد." />
      <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
        {WEEK_DAYS.map((d, i) => (
          <div key={d.value} className="flex items-center gap-3 px-4 py-2.5">
            <button
              type="button"
              onClick={() => openDay(i)}
              className="flex min-w-0 flex-1 flex-col items-start text-right"
            >
              <span className="text-sm font-semibold text-foreground">{d.label}</span>
              <span
                className={cn(
                  "truncate text-xs tabular-nums",
                  days[i].working ? "text-foreground" : "text-foreground-muted"
                )}
              >
                {formatWorkRanges(days[i])}
              </span>
            </button>
            <Switch
              checked={days[i].working}
              onCheckedChange={(working) =>
                setDays((prev) => prev.map((x, j) => (j === i ? { ...x, working } : x)))
              }
              aria-label={`${d.label} کار می‌کند`}
            />
          </div>
        ))}
      </div>

      {dirty ? (
        <div className="sticky bottom-24 z-20 flex items-center gap-2 rounded-[16px] bg-background-elevated p-3 shadow-lg lg:bottom-4">
          <p className="flex-1 text-xs text-foreground-muted">تغییرات ذخیره نشده</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDays(serverDays)}
          >
            لغو
          </Button>
          <Button type="button" size="sm" className="rounded-[12px]" isLoading={saving} onClick={() => void save()}>
            ذخیره‌ی برنامه
          </Button>
        </div>
      ) : null}

      <BottomSheet open={editing != null} onClose={() => setEditing(null)}>
        {editing != null ? (
          <div className="flex flex-col gap-4">
            <h3 className="text-base font-bold text-foreground">{WEEK_DAYS[editing].label}</h3>
            <WorkRangesFields ranges={draft.ranges} onChange={(ranges) => setDraft({ ...draft, ranges })} />
            {draftError ? <p className="text-xs text-error">{draftError}</p> : null}
            <Button type="button" className="w-full rounded-[12px]" disabled={!!draftError} onClick={() => applyDraft(false)}>
              تأیید
            </Button>
            <button
              type="button"
              disabled={!!draftError}
              onClick={() => applyDraft(true)}
              className="text-sm font-semibold text-primary disabled:opacity-50"
            >
              همین ساعت برای همه‌ی روزهای کاری
            </button>
          </div>
        ) : null}
      </BottomSheet>
    </section>
  );
}
