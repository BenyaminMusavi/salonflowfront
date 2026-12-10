"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CaretDownIcon,
  ChatCircleTextIcon,
  DotsThreeIcon,
  PhoneIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/shared/components/primitives/drawer/Drawer";
import { Button } from "@/shared/components/primitives/button/Button";
import AppointmentCoordination from "@/shared/components/composites/appointment-coordination/AppointmentCoordination";
import { useAppointmentCoordination } from "@/services/domains/appointments/hooks/useAppointmentCoordination";
import { useIsSalonStaff } from "../_components/useIsSalonStaff";
import { AppointmentSource, AppointmentStatus } from "@/services/common/enums/domain-enums";
import type { IAgendaItem, ISalonAppointmentDetails } from "@/services/domains/appointments/types/appointments.type";
import {
  useMutateSalonAppointment,
  useQueryAppointmentDeposit,
  useQuerySalonAppointmentDetails,
} from "@/services/domains/appointments/hooks";
import { appointmentStatusLabel } from "@/services/domains/appointments/utils/appointment-display";
import { historyReasonLabel } from "@/services/domains/appointments/utils/historyReason";
import {
  canShowAppointmentTotals,
  emptyServicesLabel,
  hasUnknownServices,
} from "@/services/domains/appointments/utils/servicesDisplay";
import { getUndoNoShowErrorMessage } from "@/services/domains/appointments/utils/undoNoShow";
import { useQueryCapabilities } from "@/services/domains/auth/hooks/useQueryCapabilities";
import { useCustomerPreviewStore } from "@/services/domains/customers/store/useCustomerPreviewStore";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { RouteAddress } from "@/shared/data/routeAddress";
import { useMediaQuery } from "@/shared/hooks";
import { formatToman } from "@/shared/utils/salonDisplay";
import { formatSalonDate, formatSalonDateTime, utcToSalonYmd } from "@/shared/utils/salonTime";
import { APP_LOCALE } from "@/shared/utils/locale";
import { cn } from "@/shared/utils/className";
import CancelAppointmentDialog from "../CancelAppointmentDialog";
import NoShowDialog from "../NoShowDialog";
import UndoNoShowDialog from "../UndoNoShowDialog";
import type { DashboardToastState } from "../_components/DashboardToast";
import { dashboardQuietButtonClass } from "../_components/buttonClasses";
import { panelSheetClass } from "../_components/panelSheet";
import { StatusMark, formatClock } from "./AgendaRow";
import { durationMinutes } from "./agendaUtils";
import { dayLabel } from "./DayTimePicker";
import { CheckoutStep } from "./CheckoutStep";
import { ConsultationBlock } from "./ConsultationBlock";
import { AppointmentPriceChangePanel } from "@/shared/components/composites/pricing/AppointmentPriceChangePanel";
import { DepositBlock, DepositStep } from "./DepositBlock";
import { RescheduleStep } from "./RescheduleStep";

function SalonAppointmentCoordination({ details }: { details: ISalonAppointmentDetails }) {
  const scheduled = Number(details.status) === AppointmentStatus.Scheduled;
  const future = Date.parse(details.startTime) > Date.now();
  const canPropose = scheduled && future && Number(details.source) === AppointmentSource.Online;
  const coordination = useAppointmentCoordination(details.publicId, true, canPropose);
  return <AppointmentCoordination coordination={coordination} salon canPropose={canPropose}
    canRecordDelay={scheduled && !future} />;
}

const closureExceptionLabels = {
  not_paid: "وجه حضوری دریافت نشد",
  amount_differs: "مبلغ حضوری فرق داشت",
  did_not_attend: "مشتری نیامد",
  still_in_progress: "خدمت هنوز ادامه دارد",
} as const;

type Step = "details" | "reschedule" | "checkout" | "complete-checkout" | "deposit";

const roundAction =
  "flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-surface-hover text-sm font-semibold text-foreground";

/** Customer line, contact buttons and visit history. */
function CustomerBlock({
  details,
  item,
  canSeePhone,
}: {
  details: ISalonAppointmentDetails | null;
  item: IAgendaItem;
  canSeePhone: boolean;
}) {
  const remember = useCustomerPreviewStore((s) => s.remember);
  const c = details?.customer;
  const name = c?.fullName || item.customerName || "مشتری";
  const phone = canSeePhone ? c?.phone ?? item.customerPhone : null;
  const publicId = c?.publicId ?? item.customerPublicId;
  const stats = c
    ? [
        c.visitsCount ? `${c.visitsCount.toLocaleString(APP_LOCALE)} مراجعه` : "مشتری جدید",
        c.lastVisitAt ? `آخرین بار ${formatSalonDate(c.lastVisitAt, { day: "numeric", month: "long" })}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  const nameNode = <span className="block truncate text-base font-bold text-foreground">{name}</span>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-brand text-base font-bold text-content-brand">
          {name.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          {publicId ? (
            <Link
              href={RouteAddress.DASHBOARD.CUSTOMER_APPOINTMENTS(publicId)}
              onClick={() => remember({ publicId, fullName: name, phone: phone ?? "" })}
              className="hover:underline"
            >
              {nameNode}
            </Link>
          ) : (
            nameNode
          )}
          {stats ? <span className="block text-xs text-foreground-muted">{stats}</span> : null}
        </div>
      </div>
      {c && c.noShowCount > 0 ? (
        <p className="flex items-center gap-1.5 text-xs text-warning">
          <WarningCircleIcon size={14} weight="bold" />
          {c.noShowCount.toLocaleString(APP_LOCALE)} بار مراجعه نکرده
        </p>
      ) : null}
      {phone ? (
        <div className="flex items-center gap-2">
          <a href={`tel:${phone}`} className={roundAction}>
            <PhoneIcon size={16} />
            تماس
          </a>
          <a href={`sms:${phone}`} className={roundAction}>
            <ChatCircleTextIcon size={16} />
            پیامک
          </a>
          <span className="px-1 text-xs text-foreground-muted" dir="ltr">
            {phone}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** Internal salon note on this appointment — the customer never sees it. */
function InternalNote({ details, onToast }: { details: ISalonAppointmentDetails; onToast: (t: DashboardToastState) => void }) {
  const mutate = useMutateSalonAppointment();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(details.internalNote ?? "");
  useEffect(() => setText(details.internalNote ?? ""), [details.internalNote]);

  const save = async () => {
    try {
      await mutate.internalNote.mutateAsync({ publicId: details.publicId, note: text.trim() || null });
      setEditing(false);
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "ذخیره‌ی یادداشت ناموفق بود.") });
    }
  };

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="flex flex-col items-start gap-0.5 px-4 py-3 text-right">
        <span className="text-xs text-foreground-muted">یادداشت سالن (مشتری نمی‌بیند)</span>
        <span className={cn("text-sm", details.internalNote ? "text-foreground" : "text-primary")}>
          {details.internalNote || "＋ افزودن یادداشت"}
        </span>
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        autoFocus
        className="w-full rounded-[12px] border border-input-border bg-input p-3 text-sm text-foreground focus:outline-none"
        placeholder="مثلاً: حساسیت به رنگ آمونیاک‌دار"
      />
      <div className="flex gap-2">
        <Button type="button" size="sm" className="rounded-[12px]" isLoading={mutate.internalNote.isPending} onClick={() => void save()}>
          ذخیره
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setText(details.internalNote ?? "");
            setEditing(false);
          }}
        >
          انصراف
        </Button>
      </div>
    </div>
  );
}

/**
 * Appointment details — bottom sheet on mobile, side panel on desktop. Everything comes from
 * `salon-details`; buttons follow the server's `allowedActions` (one primary action per status),
 * reschedule and checkout are steps in the same sheet, cancel / no-show confirm, check-in and
 * complete offer a 5-minute undo.
 */
export function AppointmentDetailsSheet({
  item: agendaItem,
  appointmentPublicId,
  resolutionMode = false,
  showBranch,
  onClose,
  onToast,
}: {
  item?: IAgendaItem | null;
  appointmentPublicId?: string;
  resolutionMode?: boolean;
  /** Kept for callers; what the user may do now comes from capabilities / allowedActions. */
  isStaff?: boolean;
  showBranch: boolean;
  onClose: () => void;
  onToast: (t: DashboardToastState) => void;
}) {
  const isStaff = useIsSalonStaff();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const { capabilities } = useQueryCapabilities();
  const publicId = appointmentPublicId ?? agendaItem?.publicId;
  const detailsQuery = useQuerySalonAppointmentDetails(publicId);
  const details = detailsQuery.data?.data ?? null;
  const item: IAgendaItem | null = agendaItem ?? (details ? {
    publicId: details.publicId,
    numericId: details.numericId,
    startTime: details.startTime,
    endTime: details.endTime,
    status: details.status,
    customerName: details.customer?.fullName ?? null,
    customerPublicId: details.customer?.publicId,
    customerPhone: details.customer?.phone,
    branchName: details.branch?.name ?? null,
    staffNames: null,
    services: details.services.map((line) => ({ ...line, name: line.name ?? "خدمت" })),
    totalPrice: details.money.total,
  } : null);
  const mutate = useMutateSalonAppointment();
  const [step, setStep] = useState<Step>("details");
  const [moreOpen, setMoreOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [noShowOpen, setNoShowOpen] = useState(false);
  const [undoNoShowOpen, setUndoNoShowOpen] = useState(false);
  const [undoNoShowError, setUndoNoShowError] = useState<string | null>(null);

  const itemKey = publicId;
  useEffect(() => {
    setStep("details");
    setMoreOpen(false);
    setHistoryOpen(false);
    setCancelOpen(false);
    setNoShowOpen(false);
    setUndoNoShowOpen(false);
    setUndoNoShowError(null);
  }, [itemKey]);

  const status = Number(details?.status ?? item?.status);
  const allowed = new Set<string>(details?.allowedActions ?? []);
  const salonDelayRecorded = details?.statusHistory?.some((entry) => entry.reason === "تأخیر سالن");
  const can = (a: string) => allowed.has(a) && (a !== "noShow" || !salonDelayRecorded);
  const busy = mutate.checkIn.isPending || mutate.complete.isPending || mutate.undo.isPending
    || !!mutate.automaticClosureException?.isPending;
  const completions = details?.statusHistory
    ?.filter((entry) => Number(entry.status) === AppointmentStatus.Completed)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const closedAutomatically = status === AppointmentStatus.Completed && completions?.[0]?.reason === "AutomaticClosure";
  const isOnline = Number(details?.source) === AppointmentSource.Online;
  const canRescheduleDirectly = can("reschedule") && !isOnline;
  const canTransferAtSameTime = can("reschedule") && isOnline && resolutionMode
    && !!details && Date.parse(details.startTime) > Date.now();
  const reportedClosure = item?.automaticClosureException;
  const canReportClosure = !!details && !reportedClosure && (closedAutomatically
    || (isOnline && (status === AppointmentStatus.Scheduled || status === AppointmentStatus.CheckedIn)
      && Date.parse(details.startTime) <= Date.now()));

  const reportClosure = async (reason: "not_paid" | "amount_differs" | "did_not_attend" | "still_in_progress") => {
    if (!details) return;
    try {
      await mutate.automaticClosureException.mutateAsync({ publicId: details.publicId, reason });
      setMoreOpen(false);
      onToast({ type: "success", message: "مورد ثبت شد. وضعیت نوبت به‌روزرسانی می‌شود." });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "ثبت مورد ممکن نشد.") });
    }
  };
  const canSeePhone = capabilities?.canSeeCustomerPhone ?? true;
  const money = details?.money;
  const showMoney = !!money && !!(capabilities?.canCollectPayment || capabilities?.canViewFinance);
  // Deposit status is money: owner views only, and only while it can still change or has settled.
  const depositQuery = useQueryAppointmentDeposit(
    item?.publicId,
    showMoney &&
      (status === AppointmentStatus.Scheduled ||
        status === AppointmentStatus.Cancelled ||
        status === AppointmentStatus.NoShow)
  );
  const deposit = depositQuery.data?.data;
  const subject = item
    ? `${item.customerName || "مشتری"} · ${dayLabel(utcToSalonYmd(item.startTime))} ${formatClock(item.startTime)}`
    : undefined;

  const undoAction = (publicId: string) => ({
    label: "بازگردانی",
    onClick: () =>
      mutate.undo.mutate(publicId, {
        onSuccess: () => onToast({ type: "success", message: "بازگردانده شد." }),
        onError: (err) => onToast({ type: "error", message: getApiErrorMessage(err, "بازگردانی ممکن نشد.") }),
      }),
  });

  const checkIn = async () => {
    if (!item?.publicId) return;
    try {
      await mutate.checkIn.mutateAsync(item.publicId);
      onToast({ type: "success", message: "ورود مشتری ثبت شد.", action: undoAction(item.publicId) });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "ثبت ورود ناموفق بود.") });
    }
  };

  const completeOnly = async () => {
    if (!item?.publicId) return;
    try {
      await mutate.complete.mutateAsync(item.publicId);
      setMoreOpen(false);
      onToast({ type: "success", message: "نوبت انجام شد.", action: undoAction(item.publicId) });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "ثبت انجام نوبت ناموفق بود.") });
    }
  };

  // Correction of a mistaken no-show. The button exists only when the server lists `undoNoShow` in
  // allowedActions; a failure keeps the dialog open (with the reason) and re-reads the details so a
  // closed window removes the button instead of leaving a dead one.
  const undoNoShow = async (reason: string) => {
    if (!item?.publicId || mutate.undoNoShow.isPending) return;
    setUndoNoShowError(null);
    try {
      await mutate.undoNoShow.mutateAsync({ publicId: item.publicId, reason });
      setUndoNoShowOpen(false);
      onToast({ type: "success", message: "«مراجعه نکرد» اصلاح شد و نوبت دوباره باز است." });
    } catch (err) {
      setUndoNoShowError(getUndoNoShowErrorMessage(err));
      void detailsQuery.refetch();
    }
  };

  const services = details?.services ?? item?.services ?? [];
  const unknownServices = !!item && hasUnknownServices(status, services);
  const showTotal = canShowAppointmentTotals(status, services);

  const paymentLabel =
    money?.paymentStatus === "paid"
      ? "پرداخت شد"
      : money?.paymentStatus === "partial"
        ? `بخشی پرداخت شده · مانده ${formatToman(money.outstanding)} تومان`
        : null;
  // With no trustworthy total (older cancelled / no-show rows) the block would otherwise be an empty box.
  const moneyHasRows = !!money && (showTotal || money.deposit > 0 || money.discount > 0 || !!paymentLabel);

  return (
    <>
      <Drawer
        open={!!item || !!appointmentPublicId}
        onOpenChange={(open) => !open && onClose()}
        direction={isDesktop ? "left" : "bottom"}
      >
        <DrawerContent className={cn("border-border bg-background", panelSheetClass(isDesktop))}>
          {item ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-safe-area pb-6 pt-2 lg:px-6 lg:pt-6">
              <DrawerTitle className="sr-only">جزئیات نوبت</DrawerTitle>
              <DrawerDescription className="sr-only">{subject}</DrawerDescription>
              {details && step === "reschedule" ? (
                <RescheduleStep details={details} transferOnly={isOnline} requireNotification={resolutionMode} onBack={() => setStep("details")} onDone={() => setStep("details")} onToast={onToast} />
              ) : details && deposit && step === "deposit" ? (
                <DepositStep
                  details={details}
                  deposit={deposit}
                  onBack={() => setStep("details")}
                  onDone={() => setStep("details")}
                  onToast={onToast}
                />
              ) : details && (step === "checkout" || step === "complete-checkout") ? (
                <CheckoutStep
                  details={details}
                  completeFirst={step === "complete-checkout"}
                  canDiscount={!!capabilities?.canViewFinance}
                  onBack={() => setStep("details")}
                  onDone={() => setStep("details")}
                  onToast={onToast}
                />
              ) : (
                <div className="flex flex-col gap-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <StatusMark status={status} />
                      <p className="mt-1 text-base font-bold text-foreground">{dayLabel(utcToSalonYmd(item.startTime))}</p>
                      <p className="text-sm tabular-nums text-foreground-muted">
                        {formatClock(item.startTime)} تا {formatClock(item.endTime)} · {durationMinutes(item)} دقیقه
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="بستن"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-surface-hover"
                    >
                      <XIcon size={18} />
                    </button>
                  </div>

                  <CustomerBlock details={details} item={item} canSeePhone={canSeePhone} />

                  <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
                    {services.map((s, i) => (
                      <div key={`${s.name}-${i}`} className="flex items-start justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">{s.name}</p>
                          {details?.services[i]?.packageServiceNames?.length ? (
                            <p className="text-xs text-foreground-muted">{details.services[i].packageServiceNames.join("، ")}</p>
                          ) : null}
                          <p className="text-xs text-foreground-muted">
                            {[s.staffName, `${s.durationMinutes} دقیقه`].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm tabular-nums text-foreground">{formatToman(s.price)}</p>
                      </div>
                    ))}
                    {unknownServices && !detailsQuery.isLoading ? (
                      <div className="flex flex-col gap-0.5 px-4 py-3">
                        <p className="text-sm font-semibold text-foreground">{emptyServicesLabel(status)}</p>
                        <p className="text-xs text-foreground-muted">
                          این نوبت قدیمی است و خدمت‌هایش در سامانه ثبت نشده؛ قیمت و مدت آن را نمی‌توان نشان داد.
                        </p>
                      </div>
                    ) : null}
                    {showBranch && (details?.branch?.name || item.branchName) ? (
                      <div className="px-4 py-3 text-xs text-foreground-muted">
                        شعبه {details?.branch?.name || item.branchName}
                        {details?.branch?.address ? ` · ${details.branch.address}` : ""}
                      </div>
                    ) : null}
                    {showMoney && money && moneyHasRows ? (
                      <div className="flex flex-col gap-1 px-4 py-3 text-sm">
                        {showTotal ? (
                          <div className="flex justify-between">
                            <span className="text-foreground-muted">جمع</span>
                            <span className="font-bold tabular-nums text-foreground">{formatToman(money.total)} تومان</span>
                          </div>
                        ) : null}
                        {money.deposit > 0 ? (
                          <div className="flex justify-between text-xs text-foreground-muted">
                            <span>بیعانه</span>
                            <span className="tabular-nums">{formatToman(money.deposit)} تومان</span>
                          </div>
                        ) : null}
                        {money.discount > 0 ? (
                          <div className="flex justify-between text-xs text-foreground-muted">
                            <span>تخفیف</span>
                            <span className="tabular-nums">{formatToman(money.discount)} تومان</span>
                          </div>
                        ) : null}
                        {paymentLabel ? (
                          <p className={cn("text-xs font-semibold", money.paymentStatus === "paid" ? "text-success" : "text-warning")}>
                            {paymentLabel}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {showMoney ? (
                    <DepositBlock
                      deposit={deposit}
                      status={status}
                      canReceive={can("collectPayment")}
                      onReceive={() => setStep("deposit")}
                    />
                  ) : null}

                  {details ? (
                    <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
                      {details.customerNote ? (
                        <div className="flex flex-col gap-0.5 px-4 py-3">
                          <span className="text-xs text-foreground-muted">یادداشت مشتری</span>
                          <span className="text-sm text-foreground">{details.customerNote}</span>
                        </div>
                      ) : null}
                      {details.customer?.note ? (
                        <div className="flex flex-col gap-0.5 px-4 py-3">
                          <span className="text-xs text-foreground-muted">درباره‌ی این مشتری</span>
                          <span className="text-sm text-foreground">{details.customer.note}</span>
                        </div>
                      ) : null}
                      <InternalNote details={details} onToast={onToast} />
                    </div>
                  ) : detailsQuery.isLoading ? (
                    <div className="h-16 animate-pulse rounded-[16px] bg-background-secondary" />
                  ) : null}

                  {details?.publicId ? (
                    <ConsultationBlock appointmentPublicId={details.publicId} onToast={onToast} />
                  ) : null}
                  {details?.publicId && !isStaff && (
                    <AppointmentPriceChangePanel appointmentId={details.publicId} owner
                      canPropose={status === AppointmentStatus.Scheduled} />
                  )}

                  {reportedClosure && closureExceptionLabels[reportedClosure] && (
                    <p className="rounded-xl bg-surface-hover p-3 text-sm">
                      استثنای بستن خودکار · {closureExceptionLabels[reportedClosure]}
                    </p>
                  )}
                  {details && (isOnline || status === AppointmentStatus.Scheduled) && <SalonAppointmentCoordination key={details.publicId} details={details} />}

                  {details?.statusHistory?.length ? (
                    <div className="flex flex-col">
                      <button
                        type="button"
                        onClick={() => setHistoryOpen((v) => !v)}
                        className="flex items-center gap-1 self-start px-1 text-xs font-semibold text-foreground-muted"
                      >
                        تاریخچه‌ی نوبت
                        <CaretDownIcon size={12} className={cn("transition-transform", historyOpen && "rotate-180")} />
                      </button>
                      {historyOpen ? (
                        <ol className="mt-2 flex flex-col gap-1.5 px-1 text-xs text-foreground-muted">
                          {details.statusHistory.map((h, i) => (
                            <li key={i}>
                              {appointmentStatusLabel(Number(h.status))} ·{" "}
                              {formatSalonDateTime(h.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                              {h.byName ? ` · ${h.byName}` : ""}
                              {historyReasonLabel(h.reason) ? ` · ${historyReasonLabel(h.reason)}` : ""}
                            </li>
                          ))}
                        </ol>
                      ) : null}
                    </div>
                  ) : null}

                  {moreOpen ? (
                    <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
                      {canReportClosure ? (
                        <div className="flex flex-col">
                          <p className="px-4 pt-3 text-xs font-semibold text-foreground-muted">گزارش برای بستن خودکار</p>
                          {(Object.keys(closureExceptionLabels) as (keyof typeof closureExceptionLabels)[]).map((reason) => (
                            <button key={reason} type="button" disabled={busy}
                              onClick={() => void reportClosure(reason)}
                              className="px-4 py-3 text-right text-sm font-semibold text-foreground hover:bg-surface-hover disabled:opacity-50">
                              {closureExceptionLabels[reason]}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {can("noShow") ? (
                        <button type="button" onClick={() => setNoShowOpen(true)} className="px-4 py-3 text-right text-sm font-semibold text-foreground hover:bg-surface-hover">
                          مراجعه نکرد
                        </button>
                      ) : null}
                      {status === AppointmentStatus.CheckedIn && can("complete") && can("collectPayment") ? (
                        <button type="button" onClick={() => void completeOnly()} className="px-4 py-3 text-right text-sm font-semibold text-foreground hover:bg-surface-hover">
                          انجام شد، بدون دریافت پرداخت
                        </button>
                      ) : null}
                      {can("cancel") ? (
                        <button type="button" onClick={() => setCancelOpen(true)} className="px-4 py-3 text-right text-sm font-semibold text-error hover:bg-surface-hover">
                          لغو نوبت
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-2">
                    {can("checkIn") ? (
                      <Button type="button" className="w-full rounded-[12px]" disabled={busy || !details} isLoading={mutate.checkIn.isPending} onClick={() => void checkIn()}>
                        مشتری رسید
                      </Button>
                    ) : can("complete") ? (
                      can("collectPayment") ? (
                        <Button type="button" className="w-full rounded-[12px]" disabled={busy || !details} onClick={() => setStep("complete-checkout")}>
                          انجام شد و دریافت{money ? ` ${formatToman(money.outstanding)} تومان` : ""}
                        </Button>
                      ) : (
                        <Button type="button" className="w-full rounded-[12px]" disabled={busy || !details} isLoading={mutate.complete.isPending} onClick={() => void completeOnly()}>
                          انجام شد
                        </Button>
                      )
                    ) : can("collectPayment") && money && money.outstanding > 0 ? (
                      <Button type="button" className="w-full rounded-[12px]" onClick={() => setStep("checkout")}>
                        دریافت {formatToman(money.outstanding)} تومان
                      </Button>
                    ) : null}

                    {can("undoNoShow") ? (
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(dashboardQuietButtonClass, "w-full rounded-[12px]")}
                        disabled={!details}
                        onClick={() => {
                          setUndoNoShowError(null);
                          setUndoNoShowOpen(true);
                        }}
                      >
                        اصلاح «مراجعه نکرد»
                      </Button>
                    ) : null}

                    {resolutionMode && can("cancel") && (
                      <Button type="button" variant="outline" className="text-error" onClick={() => setCancelOpen(true)}>
                        لغو از طرف سالن
                      </Button>
                    )}
                    {canReportClosure || canRescheduleDirectly || canTransferAtSameTime || can("noShow") || can("cancel") ? (
                      <div className="flex gap-2">
                        {canRescheduleDirectly || canTransferAtSameTime ? (
                          <Button
                            type="button"
                            variant="outline"
                            className={cn(dashboardQuietButtonClass, "flex-1 rounded-[12px]")}
                            disabled={!details}
                            onClick={() => setStep("reschedule")}
                          >
                            {canTransferAtSameTime ? "انتقال به پرسنل در همین زمان" : "جابه‌جایی"}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="outline"
                          aria-label="کارهای بیشتر"
                          aria-expanded={moreOpen}
                          className={cn(dashboardQuietButtonClass, "rounded-[12px]", !canRescheduleDirectly && "flex-1")}
                          onClick={() => setMoreOpen((v) => !v)}
                        >
                          <DotsThreeIcon size={20} weight="bold" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          ) : appointmentPublicId ? (
            <div className="flex flex-col gap-3 p-5">
              <DrawerTitle>جزئیات نوبت</DrawerTitle>
              <DrawerDescription>
                {detailsQuery.isError ? "دریافت نوبت ممکن نشد. دسترسی یا شناسه نوبت را بررسی کنید." : "در حال دریافت نوبت…"}
              </DrawerDescription>
              <Button type="button" variant="outline" onClick={onClose}>بستن</Button>
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>

      <CancelAppointmentDialog
        appointmentId={cancelOpen ? item?.numericId ?? 0 : null}
        subject={subject}
        salonInitiated={resolutionMode}
        onClose={() => setCancelOpen(false)}
        isPending={mutate.cancel.isPending}
        onConfirm={async (reason, notifyCustomer) => {
          if (!item?.publicId) return;
          try {
            await mutate.cancel.mutateAsync({ publicId: item.publicId, reason, notifyCustomer });
            onToast({ type: "success", message: "نوبت لغو شد." });
          } catch (err) {
            onToast({ type: "error", message: getApiErrorMessage(err, "لغو نوبت ناموفق بود.") });
          }
          setCancelOpen(false);
          setMoreOpen(false);
        }}
      />
      <UndoNoShowDialog
        open={undoNoShowOpen && can("undoNoShow")}
        subject={subject}
        isPending={mutate.undoNoShow.isPending}
        error={undoNoShowError}
        onClose={() => setUndoNoShowOpen(false)}
        onConfirm={undoNoShow}
      />
      <NoShowDialog
        appointmentId={noShowOpen ? item?.numericId ?? 0 : null}
        subject={subject}
        onClose={() => setNoShowOpen(false)}
        isPending={mutate.noShow.isPending}
        canWaivePenalty={!isStaff}
        onConfirm={async (notifyCustomer, waivePenaltyReason) => {
          if (!item?.publicId) return;
          try {
            await mutate.noShow.mutateAsync({ publicId: item.publicId, notifyCustomer, waivePenaltyReason });
            onToast({ type: "success", message: "«مراجعه نکرد» ثبت شد." });
          } catch (err) {
            onToast({ type: "error", message: getApiErrorMessage(err, "ثبت ناموفق بود.") });
            return;
          }
          setNoShowOpen(false);
          setMoreOpen(false);
        }}
      />
    </>
  );
}
