"use client";

import { confirmNavigation, useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import staffService from "@/services/domains/staff/staff.service";
import { getScheduleQueryScope, invalidateScheduleQueries, STAFF_TIME_BLOCKS_QUERY_KEY } from "@/services/domains/staff/scheduleQueries";
import { StaffTimeBlockStatus, type IStaffTimeBlock, type IScheduleConflict } from "@/services/domains/staff/types/staff.type";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import BottomSheet from "@/shared/components/composites/bottom-sheet/BottomSheet";
import { Button } from "@/shared/components/primitives/button/Button";
import { Input } from "@/shared/components/primitives/input/Input";
import { addDaysYmd, formatSalonDate, formatSalonDayTime, salonTodayYmd, salonWallClockToUtcIso, utcToSalonTime, utcToSalonYmd, ymdToDate } from "@/shared/utils/salonTime";
import { DashboardDateField } from "../_components/DashboardDateField";
import type { DashboardToastState } from "../_components/DashboardToast";
import { ScheduleConflicts } from "./WeeklyScheduleEditor";
import { scheduleErrorConflicts, scheduleErrorMessage } from "./scheduleUtils";

const blank = () => ({ id: null as string | null, date: salonTodayYmd(), endDate: "", allDay: false, start: "12:00", end: "13:00", note: "" });

function isAllDayBlock(block: IStaffTimeBlock) {
  return utcToSalonTime(block.start) === "00:00:00" && utcToSalonTime(block.end) === "00:00:00";
}

function blockLabel(block: IStaffTimeBlock) {
  if (!isAllDayBlock(block)) return `${formatSalonDayTime(block.start)} تا ${formatSalonDayTime(block.end)}`;
  const first = utcToSalonYmd(block.start);
  const last = addDaysYmd(utcToSalonYmd(block.end), -1);
  const dateLabel = formatSalonDate(ymdToDate(first));
  return first === last ? `${dateLabel} · تمام روز` : `${dateLabel} تا ${formatSalonDate(ymdToDate(last))} · تمام روز`;
}

export function HourlyLeaveEditor({ staffPublicId, onToast }: {
  staffPublicId?: string;
  onToast: (toast: DashboardToastState) => void;
}) {
  const salonId = useSalonContextStore((state) => state.salonId);
  const client = useQueryClient();
  const title = staffPublicId ? "مرخصی ساعتی" : "تعطیلی سالن";
  const query = useQuery({
    queryKey: [STAFF_TIME_BLOCKS_QUERY_KEY, salonId, staffPublicId],
    queryFn: () => staffPublicId ? staffService.listTimeBlocks(staffPublicId) : staffService.listSalonClosures(),
    enabled: !!salonId,
  });
  const policyKey = ["HOURLY_LEAVE_POLICY", salonId] as const;
  const policy = useQuery({ queryKey: policyKey, queryFn: () => staffService.getHourlyLeavePolicy(), enabled: !!salonId && !!staffPublicId });
  const canManage = policy.data?.data?.canManage === true;
  const [draft, setDraft] = useState<ReturnType<typeof blank> | null>(null);
  const [initialDraft, setInitialDraft] = useState<ReturnType<typeof blank> | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflicts, setConflicts] = useState<IScheduleConflict[]>([]);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(initialDraft);
  useUnsavedChanges(dirty);

  const open = (block?: IStaffTimeBlock) => {
    setConflicts([]);
    setConfirmCancel(false);
    const allDay = !!block && isAllDayBlock(block);
    const lastDate = block ? (allDay ? addDaysYmd(utcToSalonYmd(block.end), -1) : utcToSalonYmd(block.end)) : "";
    const next = block ? {
      id: block.publicId,
      date: utcToSalonYmd(block.start),
      endDate: lastDate === utcToSalonYmd(block.start) ? "" : lastDate,
      allDay,
      start: utcToSalonTime(block.start).slice(0, 5),
      end: utcToSalonTime(block.end).slice(0, 5),
      note: block.note ?? "",
    } : blank();
    setInitialDraft(next);
    setDraft(next);
  };

  const valid = !!draft?.date && (draft.allDay
    ? (!draft.endDate || draft.endDate >= draft.date)
    : !!draft.start && !!draft.end && `${draft.date}T${draft.start}` < `${draft.endDate || draft.date}T${draft.end}`);

  const submit = async (cancel: boolean) => {
    if (!draft || saving || (cancel ? !draft.id : !valid)) return;
    setSaving(true);
    setConflicts([]);
    const scope = getScheduleQueryScope();
    try {
      let pending = false;
      if (cancel && draft.id) {
        if (staffPublicId) await staffService.deleteTimeBlock(staffPublicId, draft.id);
        else await staffService.deleteSalonClosure(draft.id);
      } else {
        const request = {
          start: salonWallClockToUtcIso(draft.date, draft.allDay ? "00:00" : draft.start),
          end: draft.allDay
            ? salonWallClockToUtcIso(addDaysYmd(draft.endDate || draft.date, 1), "00:00")
            : salonWallClockToUtcIso(draft.endDate || draft.date, draft.end),
          note: draft.note.trim() || null,
        };
        if (staffPublicId) {
          await staffService.saveTimeBlock(staffPublicId, draft.id, request, true);
          const result = await staffService.saveTimeBlock(staffPublicId, draft.id, request);
          pending = result.data?.status === StaffTimeBlockStatus.Pending;
        } else {
          await staffService.saveSalonClosure(draft.id, request, true);
          await staffService.saveSalonClosure(draft.id, request);
        }
      }
      await invalidateScheduleQueries(client, scope.salonId, scope.salonPublicId);
      setDraft(null);
      onToast({ type: "success", message: pending ? "درخواست برای تأیید مدیر ثبت شد." : `${title} ${cancel ? "لغو" : "ثبت"} شد.` });
    } catch (error) {
      const affected = scheduleErrorConflicts(error);
      setConflicts(affected);
      if (affected.length === 0)
        onToast({ type: "error", message: scheduleErrorMessage(error, `تغییر ${title} ناموفق بود.`) });
    } finally {
      setSaving(false);
    }
  };

  const changePolicy = async (required: boolean) => {
    setSaving(true);
    try {
      const response = await staffService.setHourlyLeavePolicy(required);
      client.setQueryData(policyKey, response);
      onToast({ type: "success", message: "تنظیم تأیید مرخصی ذخیره شد." });
    } catch (error) {
      onToast({ type: "error", message: scheduleErrorMessage(error, "ذخیره تنظیم تأیید ناموفق بود.") });
    } finally {
      setSaving(false);
    }
  };

  const review = async (blockId: string, approve: boolean) => {
    if (!staffPublicId) return;
    setSaving(true);
    setConflicts([]);
    const scope = getScheduleQueryScope();
    try {
      await staffService.reviewTimeBlock(staffPublicId, blockId, approve);
      await invalidateScheduleQueries(client, scope.salonId, scope.salonPublicId);
      onToast({ type: "success", message: approve ? "درخواست تأیید شد." : "درخواست رد شد." });
    } catch (error) {
      const affected = scheduleErrorConflicts(error);
      setConflicts(affected);
      if (affected.length === 0)
        onToast({ type: "error", message: scheduleErrorMessage(error, "بررسی درخواست ناموفق بود.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-semibold text-foreground-muted">{title}</h2>
        <button type="button" className="text-xs font-semibold text-primary" onClick={() => open()}>
          افزودن
        </button>
      </div>
      {canManage && (
        <label className="flex items-center gap-2 px-1 text-sm">
          <input type="checkbox" disabled={saving} checked={policy.data?.data?.required === true}
            onChange={(event) => void changePolicy(event.target.checked)} />
          تأیید مدیر برای درخواست پرسنل الزامی است
        </label>
      )}
      {!draft && <ScheduleConflicts conflicts={conflicts} title="نوبت با درخواست مرخصی تداخل دارد." />}
      {query.isError && <p className="text-xs text-error">دریافت فهرست {title} ناموفق بود.</p>}
      {query.data?.data?.map((block) => (
        <div key={block.publicId} className="rounded-[12px] bg-background-secondary px-4 py-3">
          <button type="button" onClick={() => open(block)}
            disabled={saving || Date.parse(block.start) <= Date.now() || block.status === StaffTimeBlockStatus.Rejected}
            className="w-full text-right text-sm disabled:opacity-60">
            {blockLabel(block)}
            <span className="block text-xs text-foreground-muted">
              {block.status === StaffTimeBlockStatus.Pending ? "در انتظار تأیید" :
                block.status === StaffTimeBlockStatus.Rejected ? "ردشده" : "تأییدشده"}
            </span>
            {block.note && <span className="block text-xs text-foreground-muted">{block.note}</span>}
          </button>
          {staffPublicId && canManage && block.status === StaffTimeBlockStatus.Pending && (
            <div className="mt-2 flex gap-2">
              <Button type="button" disabled={saving || Date.parse(block.start) <= Date.now()}
                onClick={() => void review(block.publicId, true)}>تأیید</Button>
              <Button type="button" variant="outline" disabled={saving}
                onClick={() => void review(block.publicId, false)}>رد</Button>
            </div>
          )}
        </div>
      ))}
      <BottomSheet open={!!draft} onClose={() => {
        if (!saving && (!dirty || confirmNavigation())) setDraft(null);
      }}>
        {draft && (
          <div className="flex flex-col gap-3">
            <h3 className="text-base font-bold">{title}</h3>
            <DashboardDateField name="hourly-leave-date" label="تاریخ شروع" value={draft.date}
              onChange={(date) => setDraft({ ...draft, date })} />
            <DashboardDateField name="hourly-leave-end-date" label="تاریخ پایان (اختیاری)" value={draft.endDate}
              onChange={(endDate) => setDraft({ ...draft, endDate })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.allDay}
                onChange={(event) => setDraft({ ...draft, allDay: event.target.checked })} />
              تمام روز
            </label>
            {!draft.allDay && <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">شروع
                <Input type="time" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
              </label>
              <label className="text-xs">پایان
                <Input type="time" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
              </label>
            </div>}
            <Input aria-label="یادداشت" value={draft.note} maxLength={500}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="یادداشت (اختیاری)" />
            {!valid && <p className="text-xs text-error">تاریخ و ساعت معتبر انتخاب کنید. پایان باید پس از شروع باشد.</p>}
            <ScheduleConflicts conflicts={conflicts} title="نوبت با این بازه تداخل دارد." />
            <Button type="button" disabled={!valid || saving} isLoading={saving && !confirmCancel} onClick={() => void submit(false)}>ذخیره</Button>
            {draft.id && (
              <Button type="button" variant="ghost" disabled={saving} onClick={() => {
                if (confirmCancel) void submit(true);
                else setConfirmCancel(true);
              }}>
                {confirmCancel ? `تأیید لغو ${title}` : `لغو ${title}`}
              </Button>
            )}
          </div>
        )}
      </BottomSheet>
    </section>
  );
}
