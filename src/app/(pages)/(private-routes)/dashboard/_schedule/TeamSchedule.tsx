"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useQueryTeamSchedule } from "@/services/domains/staff/hooks";
import { useQueryAuthMe } from "@/services/domains/auth/hooks/useQueryAuthMe";
import type { ITeamScheduleEvent, ITeamScheduleRow } from "@/services/domains/staff/types/staff.type";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { RouteAddress } from "@/shared/data/routeAddress";
import { addDaysYmd, formatSalonDate, salonTodayYmd, utcToSalonTime, utcToSalonYmd, ymdToDate } from "@/shared/utils/salonTime";
import { jalaliMonthStart, nextMonthStart, prevMonthStart, weekColumn, WEEKDAY_HEADERS } from "@/shared/components/composites/date-picker/MonthCalendar";
import { cn } from "@/shared/utils/className";
import { DashboardSelect } from "../_components/DashboardSelect";

type View = "day" | "week" | "month";
type CalendarPosition = { anchor: string; view: View; staffPublicId: string };

function readPosition(key: string, today: string): CalendarPosition {
  const fallback: CalendarPosition = { anchor: today, view: "week", staffPublicId: "" };
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as Partial<CalendarPosition> | null;
    if (!saved?.anchor || !/^\d{4}-\d{2}-\d{2}$/.test(saved.anchor)) return fallback;
    const date = ymdToDate(saved.anchor);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== saved.anchor) return fallback;
    if (saved.view !== "day" && saved.view !== "week" && saved.view !== "month") return fallback;
    return {
      anchor: saved.anchor,
      view: saved.view,
      staffPublicId: typeof saved.staffPublicId === "string" ? saved.staffPublicId : "",
    };
  } catch {
    return fallback;
  }
}

const views: { id: View; label: string }[] = [
  { id: "day", label: "روزانه" },
  { id: "week", label: "هفتگی" },
  { id: "month", label: "ماهانه" },
];

const eventStyles: Record<ITeamScheduleEvent["kind"], { label: string; tone: string; dot: string }> = {
  work: { label: "ساعات کاری", tone: "bg-surface-brand text-content-brand", dot: "bg-primary" },
  break: { label: "استراحت", tone: "bg-surface-warning text-warning", dot: "bg-warning" },
  leave: { label: "مرخصی", tone: "bg-surface-hover text-foreground", dot: "bg-foreground-muted" },
  closure: { label: "تعطیلی سالن", tone: "bg-error-background text-error", dot: "bg-error" },
  appointment: { label: "نوبت", tone: "bg-success/15 text-success", dot: "bg-success" },
};

const dateLabel = (day: string) => formatSalonDate(ymdToDate(day), { weekday: "long", day: "numeric", month: "long" });
const eventKey = (event: ITeamScheduleEvent) => `${event.kind}-${event.start}-${event.end}-${event.appointmentPublicId ?? ""}`;

export function calendarDays(view: View, anchor: string): string[] {
  if (view === "day") return [anchor];
  if (view === "week") {
    const start = addDaysYmd(anchor, -weekColumn(anchor));
    return Array.from({ length: 7 }, (_, index) => addDaysYmd(start, index));
  }

  const start = jalaliMonthStart(anchor);
  const end = nextMonthStart(start);
  const result: string[] = [];
  for (let date = start; date < end; date = addDaysYmd(date, 1)) result.push(date);
  return result;
}

function EventRow({ event, day, salonPublicId }: {
  event: ITeamScheduleEvent;
  day: string;
  salonPublicId: string | null;
}) {
  const { label, tone } = eventStyles[event.kind];
  const start = utcToSalonTime(event.start).slice(0, 5);
  const nextDayEnd = utcToSalonYmd(event.end) > day;
  const end = nextDayEnd ? "۲۴:۰۰" : utcToSalonTime(event.end).slice(0, 5);
  const allDay = start === "00:00" && nextDayEnd;
  const className = cn("flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs", tone);
  const content = (
    <>
      <span>{label}{event.customerName ? ` · ${event.customerName}` : ""}</span>
      <span className="shrink-0 tabular-nums">{allDay ? "تمام روز" : `${start} تا ${end}`}</span>
    </>
  );
  return event.appointmentPublicId ? (
    <Link className={className} href={`${RouteAddress.DASHBOARD.SCHEDULE_APPOINTMENT(event.appointmentPublicId)}${salonPublicId ? `?salon=${encodeURIComponent(salonPublicId)}` : ""}`}>
      {content}
    </Link>
  ) : <div className={className}>{content}</div>;
}

function DayAgenda({ date, team, salonPublicId }: {
  date: string;
  team: ITeamScheduleRow[];
  salonPublicId: string | null;
}) {
  const people = team.map((row) => ({ staff: row.staff, day: row.days.find((day) => day.date === date) }));
  const closures = [...new Map(people.flatMap((row) => row.day?.events ?? [])
    .filter((event) => event.kind === "closure").map((event) => [eventKey(event), event])).values()];

  return (
    <section className="grid min-w-0 gap-2 rounded-[16px] bg-background-secondary p-3">
      <h3 className="text-sm font-bold">{dateLabel(date)}</h3>
      {closures.map((event) => <EventRow key={eventKey(event)} event={event} day={date} salonPublicId={salonPublicId} />)}
      {people.length === 0 && <p className="text-xs text-foreground-muted">پرسنلی برای نمایش وجود ندارد.</p>}
      {people.map(({ staff, day }) => {
        const events = day?.events?.filter((event) => event.kind !== "closure") ?? [];
        return (
          <div key={staff.publicId} className="grid gap-1.5 border-t border-border pt-2">
            <Link href={RouteAddress.DASHBOARD.STAFF_DETAILS(staff.publicId)} className="text-sm font-semibold hover:underline">
              {staff.fullName?.trim() || "پرسنل"}
            </Link>
            {events.length ? events.map((event, index) => (
              <EventRow key={`${eventKey(event)}-${index}`} event={event} day={date} salonPublicId={salonPublicId} />
            )) : <p className="text-xs text-foreground-muted">ساعت کاری یا نوبتی ثبت نشده است.</p>}
          </div>
        );
      })}
    </section>
  );
}

export function TeamSchedule() {
  const salonPublicId = useSalonContextStore((state) => state.salonPublicId);
  const branchPublicId = useSalonContextStore((state) => state.branchPublicId);
  const userId = useQueryAuthMe().data?.data?.userId;
  const storageKey = userId && salonPublicId
    ? `saffa:team-calendar:${userId}:${salonPublicId}:${branchPublicId ?? "all"}`
    : "";
  return <TeamCalendar key={storageKey} storageKey={storageKey} salonPublicId={salonPublicId} />;
}

function TeamCalendar({ salonPublicId, storageKey }: { salonPublicId: string | null; storageKey: string }) {
  const today = salonTodayYmd();
  const [position, setPosition] = useState<CalendarPosition>(() =>
    readPosition(storageKey, today),
  );
  const { anchor, view, staffPublicId } = position;
  const updatePosition = (change: Partial<CalendarPosition>) => {
    const next = { ...position, ...change };
    if (storageKey) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // The current page can still change position when storage is unavailable.
      }
    }
    setPosition(next);
  };

  const days = useMemo(() => calendarDays(view, anchor), [view, anchor]);
  const query = useQueryTeamSchedule(days[0], days[days.length - 1]);
  const team = query.data?.data ?? [];
  const filtered = staffPublicId ? team.filter((row) => row.staff.publicId === staffPublicId) : team;
  const kindsByDate = useMemo(() => {
    const kinds = new Map<string, Set<ITeamScheduleEvent["kind"]>>();
    for (const row of filtered) {
      for (const day of row.days) {
        const current = kinds.get(day.date) ?? new Set<ITeamScheduleEvent["kind"]>();
        for (const event of day.events ?? []) current.add(event.kind);
        kinds.set(day.date, current);
      }
    }
    return kinds;
  }, [filtered]);

  const move = (direction: -1 | 1) => {
    if (view === "month") {
      const month = jalaliMonthStart(anchor);
      updatePosition({ anchor: direction < 0 ? prevMonthStart(month) : nextMonthStart(month) });
    } else {
      updatePosition({ anchor: addDaysYmd(anchor, direction * (view === "week" ? 7 : 1)) });
    }
  };

  const period = view === "month"
    ? formatSalonDate(ymdToDate(days[0]), { month: "long", year: "numeric" })
    : view === "week" ? `${dateLabel(days[0])} تا ${dateLabel(days[6])}` : dateLabel(anchor);

  return (
    <section aria-label="تقویم کاری" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" aria-label="نمای تقویم">
          {views.map((option) => (
            <button key={option.id} type="button" aria-pressed={view === option.id} onClick={() => updatePosition({ view: option.id })}
              className={cn("rounded-lg px-3 py-2 text-xs font-semibold",
                view === option.id ? "bg-primary text-primary-foreground" : "bg-surface-hover text-foreground-muted")}>
              {option.label}
            </button>
          ))}
        </div>
        <DashboardSelect aria-label="فیلتر پرسنل" value={staffPublicId}
          onChange={(event) => updatePosition({ staffPublicId: event.target.value })}>
          <option value="">همه پرسنل</option>
          {team.map(({ staff }) => (
            <option key={staff.publicId} value={staff.publicId}>{staff.fullName?.trim() || "پرسنل"}</option>
          ))}
        </DashboardSelect>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => move(-1)} aria-label="بازه قبل" className="grid h-9 w-9 place-items-center rounded-lg bg-surface-hover">
          <CaretRightIcon size={16} />
        </button>
        <p className="flex-1 text-center text-xs font-semibold" aria-live="polite">{period}</p>
        <button type="button" onClick={() => move(1)} aria-label="بازه بعد" className="grid h-9 w-9 place-items-center rounded-lg bg-surface-hover">
          <CaretLeftIcon size={16} />
        </button>
        <button type="button" onClick={() => updatePosition({ anchor: today })} className="rounded-lg bg-surface-hover px-2 py-2 text-xs">امروز</button>
      </div>
      <ul aria-label="راهنمای رنگ‌ها" className="flex flex-wrap gap-2 text-xs">
        {Object.values(eventStyles).map(({ label, dot }) => (
          <li key={label} className="flex items-center gap-1"><span className={cn("h-2 w-2 rounded-full", dot)} />{label}</li>
        ))}
      </ul>
      {query.isLoading ? (
        <div aria-label="در حال بارگذاری" className="h-48 animate-pulse rounded-[16px] bg-background-secondary" />
      ) : query.isError ? (
        <button type="button" onClick={() => void query.refetch()} className="text-right text-sm text-error">
          دریافت تقویم ناموفق بود. تلاش مجدد
        </button>
      ) : view === "month" ? (
        <>
          <div className="grid grid-cols-7 gap-1 rounded-[16px] bg-background-secondary p-2 text-center">
            {WEEKDAY_HEADERS.map((weekday) => <span key={weekday} className="py-1 text-xs text-foreground-muted">{weekday}</span>)}
            {Array.from({ length: weekColumn(days[0]) }, (_, i) => <span key={`pad-${i}`} />)}
            {days.map((day) => (
              <button key={day} type="button" aria-label={dateLabel(day)} aria-pressed={day === anchor}
                onClick={() => updatePosition({ anchor: day })}
                className={cn("flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg text-xs",
                  day === anchor ? "bg-primary text-primary-foreground" : "hover:bg-surface-hover",
                  day === today && day !== anchor && "ring-1 ring-primary")}>
                {formatSalonDate(ymdToDate(day), { day: "numeric" })}
                <span aria-hidden="true" className="flex flex-wrap justify-center gap-0.5">
                  {[...(kindsByDate.get(day) ?? [])].map((kind) => (
                    <i key={kind} className={cn("h-1.5 w-1.5 rounded-full", eventStyles[kind].dot, day === anchor && "ring-1 ring-primary-foreground")} />
                  ))}
                </span>
              </button>
            ))}
          </div>
          <DayAgenda date={anchor} team={filtered} salonPublicId={salonPublicId} />
        </>
      ) : (
        <div className={cn("grid gap-2", view === "week" && "sm:grid-cols-2 lg:grid-cols-3")}>
          {days.map((date) => <DayAgenda key={date} date={date} team={filtered} salonPublicId={salonPublicId} />)}
        </div>
      )}
    </section>
  );
}
