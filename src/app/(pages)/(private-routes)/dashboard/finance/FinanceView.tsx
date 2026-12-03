"use client";

import { useMemo, useState } from "react";
import { CaretLeftIcon, ChartLineIcon, HandCoinsIcon } from "@phosphor-icons/react";
import BottomSheet from "@/shared/components/composites/bottom-sheet/BottomSheet";
import { useQueryInvoices } from "@/services/domains/invoices/hooks";
import { useQueryReceivedPayments } from "@/services/domains/payments/hooks";
import { PaymentStatus } from "@/services/common/enums/domain-enums";
import type { IInvoice } from "@/services/domains/invoices/types/invoices.type";
import { useQueryRevenueByMethod, useQueryZReport, useQueryDashboardSummary } from "@/services/domains/reports/hooks";
import { paymentMethodLabel } from "@/services/domains/reports/utils/report-display";
import { asNumber, asReportRows, metricFromUnknown } from "@/services/domains/reports/utils/report-mappers";
import type { IRevenueByMethodRow } from "@/services/domains/reports/types/reports.type";
import { RouteAddress } from "@/shared/data/routeAddress";
import { formatToman } from "@/shared/utils/salonDisplay";
import { formatSalonDate, formatSalonDateTime, utcToSalonTime } from "@/shared/utils/salonTime";
import { APP_LOCALE } from "@/shared/utils/locale";
import { cn } from "@/shared/utils/className";
import {
  DashboardPage,
  DashboardPageHeader,
  DashboardSkeleton,
  DashboardToast,
  type DashboardToastState,
} from "../_components";
import { PanelListGroup, PanelListRow } from "../_components/PanelList";
import { PERIOD_LABEL, periodRange, type PeriodId } from "../_components/periods";
import { PaymentStep } from "../_agenda/PaymentStep";

const PERIODS: PeriodId[] = ["today", "yesterday", "week", "month"];
const PAYMENTS_STEP = 10;
const UNPAID_STATUSES = [2, 3, 6]; // Issued, PartiallyPaid, and historical Refunded that still has a real remainder

const chip = (active: boolean) =>
  cn(
    "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
    active ? "bg-primary text-primary-foreground" : "bg-surface-hover text-foreground-muted"
  );

function currentAmount(value: unknown): number {
  if (value && typeof value === "object" && "current" in value) {
    return asNumber((value as { current?: unknown }).current) ?? 0;
  }
  return metricFromUnknown(value).value ?? asNumber(value) ?? 0;
}

function MoneyLine({ label, amount, strong }: { label: string; amount: number | null | undefined; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5">
      <span className={cn("text-sm", strong ? "font-bold text-foreground" : "text-foreground-muted")}>{label}</span>
      <span className={cn("tabular-nums", strong ? "text-base font-bold text-foreground" : "text-sm text-foreground")}>
        {formatToman(amount ?? 0)} تومان
      </span>
    </div>
  );
}

/**
 * «مالی» — money for a period: what came in (by method), what is still unpaid (collect it right
 * here), and the way to staff payouts and the performance report.
 */
export default function FinanceView() {
  const [period, setPeriod] = useState<PeriodId>("today");
  const [paying, setPaying] = useState<IInvoice | null>(null);
  const [toast, setToast] = useState<DashboardToastState>(null);
  const range = periodRange(period);
  const singleDay = range.from === range.to;
  const [paymentsShown, setPaymentsShown] = useState(PAYMENTS_STEP);
  const received = useQueryReceivedPayments({ from: range.from, to: range.to, pageSize: paymentsShown });
  const receivedResult = received.data?.data;

  const zReport = useQueryZReport(singleDay ? range.from : undefined);
  const summary = useQueryDashboardSummary(singleDay ? undefined : range);
  const byMethod = useQueryRevenueByMethod(singleDay ? undefined : range);

  const issued = useQueryInvoices({ status: 2, pageSize: 50 });
  const partial = useQueryInvoices({ status: 3, pageSize: 50 });
  const refundedRemainder = useQueryInvoices({ status: 6, pageSize: 50 });
  const unpaid = useMemo(
    () =>
      [...(issued.data?.data?.items ?? []), ...(partial.data?.data?.items ?? []), ...(refundedRemainder.data?.data?.items ?? [])]
        .filter((x) => UNPAID_STATUSES.includes(Number(x.status)) && (x.outstandingAmount ?? 0) > 0)
        .sort((a, b) => String(b.issuedAt ?? "").localeCompare(String(a.issuedAt ?? ""))),
    [issued.data, partial.data, refundedRemainder.data]
  );
  const unpaidTotal = unpaid.reduce((sum, x) => sum + (x.outstandingAmount ?? 0), 0);

  const z = zReport.data?.data;
  const s = summary.data?.data;
  const methodPayload = byMethod.data?.data as
    | {
        methods?: { label?: string; amount?: number }[];
        refunds?: number;
        collected?: number;
        netCollected?: number;
      }
    | undefined;
  const methodRows = (methodPayload?.methods ?? asReportRows<IRevenueByMethodRow>(byMethod.data?.data)).filter(
    (r) => ((r as { amount?: number }).amount ?? (r as IRevenueByMethodRow).collected ?? 0) !== 0
  );
  const loading = singleDay ? zReport.isLoading : summary.isLoading || byMethod.isLoading;

  const headline = singleDay ? (z?.cashDrawerNet ?? z?.cashNet ?? 0) : (methodPayload?.collected ?? asNumber(s?.collected) ?? 0);
  const channel = (label: string, gross?: number, refunds?: number, net?: number) => {
    const g = gross ?? 0;
    const r = refunds ?? 0;
    const n = net ?? g - r;
    return g !== 0 || r !== 0
      ? [
          { label: `${label} (ناخالص)`, amount: g },
          ...(r !== 0 ? [{ label: `برگشت ${label}`, amount: r }] : []),
          { label: `خالص ${label}`, amount: n },
        ]
      : [];
  };
  const lines: { label: string; amount: number }[] = singleDay
    ? [
        { label: "نقد (ناخالص)", amount: z?.cashTotal ?? 0 },
        { label: "برگشت نقد", amount: z?.cashRefunds ?? 0 },
        { label: "خالص نقد (صندوق)", amount: z?.cashDrawerNet ?? z?.cashNet ?? 0 },
        ...((z?.cashTips ?? 0) !== 0 ? [{ label: "انعام نقد (داخل صندوق)", amount: z?.cashTips ?? 0 }] : []),
        ...((z?.cardTips ?? 0) !== 0 ? [{ label: "انعام کارت (کانال کارت)", amount: z?.cardTips ?? 0 }] : []),
        ...((z?.transferTips ?? 0) !== 0 ? [{ label: "انعام انتقال (کانال انتقال)", amount: z?.transferTips ?? 0 }] : []),
        ...((z?.directTips ?? 0) !== 0 ? [{ label: "انعام مستقیم (آمار)", amount: z?.directTips ?? 0 }] : []),
        ...channel("کارت", z?.cardTotal, z?.cardRefunds, z?.cardNet),
        ...((z?.assumedInPersonTotal ?? 0) > 0
          ? [{ label: "پرداخت حضوری — ثبت خودکار", amount: z?.assumedInPersonTotal ?? 0 }]
          : []),
        ...channel("انتقال", z?.transferTotal, z?.transferRefunds, z?.transferNet),
        ...channel("آنلاین", z?.onlineTotal, z?.onlineRefunds, z?.onlineNet),
        ...channel("کیف پول", z?.walletTotal, z?.walletRefunds, z?.walletNet),
        { label: "جمع دریافتی ناخالص", amount: z?.collectedTotal ?? 0 },
        { label: "خالص دریافتی", amount: z?.netCollected ?? 0 },
        { label: "درآمد خدمات", amount: z?.serviceLineTotal ?? 0 },
        { label: "برگشت فاکتور نهایی", amount: z?.finalInvoiceRefunds ?? 0 },
        { label: "وجه نگهداری‌شده (داخل درآمد)", amount: z?.retainedFees ?? 0 },
        { label: "درآمد خدمات شناسایی‌شده", amount: z?.netServiceRevenue ?? 0 },
      ]
    : [
        ...methodRows.map((r) => ({
          label: ("label" in r ? r.label : undefined) || ("methodName" in r ? r.methodName : undefined) || paymentMethodLabel("paymentMethod" in r ? r.paymentMethod : undefined),
          amount: ("amount" in r ? r.amount : undefined) ?? ("collected" in r ? r.collected : undefined) ?? 0,
        })),
        { label: "برگشت‌ها", amount: methodPayload?.refunds ?? 0 },
        { label: "خالص دریافتی", amount: methodPayload?.netCollected ?? (methodPayload?.collected ?? 0) - (methodPayload?.refunds ?? 0) },
        { label: "درآمد خدمات (ناخالص خطوط)", amount: asNumber((s as { serviceLineTotal?: unknown } | undefined)?.serviceLineTotal) ?? 0 },
        { label: "برگشت فاکتور نهایی", amount: asNumber((s as { finalInvoiceRefunds?: unknown } | undefined)?.finalInvoiceRefunds) ?? 0 },
        { label: "وجه نگهداری‌شده (داخل درآمد)", amount: asNumber((s as { retainedFees?: unknown } | undefined)?.retainedFees) ?? 0 },
        { label: "درآمد خدمات شناسایی‌شده", amount: currentAmount(s?.serviceRevenue) },
      ];
  const tips = singleDay
    ? z?.tipsTotal
    : asNumber((s as unknown as Record<string, unknown> | undefined)?.tipsTotal);

  return (
    <DashboardPage className="gap-5">
      <DashboardPageHeader title="مالی" />

      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            className={chip(period === p)}
            onClick={() => {
              setPeriod(p);
              setPaymentsShown(PAYMENTS_STEP);
            }}
          >
            {PERIOD_LABEL[p]}
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold text-foreground-muted">
          {singleDay ? "صندوق روز" : "دریافتی‌ها"}
        </h2>
        {loading ? (
          <DashboardSkeleton cards={1} rows={4} />
        ) : (
          <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
            <div className="px-4 py-4">
              <p className="text-xs text-foreground-muted">{singleDay ? "صندوق نقد" : "جمع دریافتی ناخالص"}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {formatToman(headline)} <span className="text-sm font-semibold text-foreground-muted">تومان</span>
              </p>
            </div>
            {lines.map((l) => (
              <MoneyLine key={l.label} label={l.label} amount={l.amount} />
            ))}
            {tips ? <MoneyLine label="انعام" amount={tips} /> : null}
            {singleDay && z?.staffCommissionTotal ? (
              <MoneyLine label="سهم پرسنل (کمیسیون)" amount={z.staffCommissionTotal} />
            ) : null}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold text-foreground-muted">
          دریافت‌ها {receivedResult?.totalCount ? `· ${receivedResult.totalCount.toLocaleString(APP_LOCALE)} مورد` : ""}
        </h2>
        {received.isLoading ? (
          <DashboardSkeleton cards={1} rows={3} />
        ) : !receivedResult?.items?.length ? (
          <p className="rounded-[16px] bg-background-secondary px-4 py-4 text-sm text-foreground-muted">
            در این بازه پرداختی ثبت نشده.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
            {receivedResult.items.map((p) => (
              <div key={p.publicId ?? p.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">{p.customerName || "مشتری"}</span>
                  <span className="block truncate text-xs text-foreground-muted">
                    {p.methodLabel || paymentMethodLabel(p.method)} ·{" "}
                    {singleDay ? utcToSalonTime(p.at).slice(0, 5) : formatSalonDateTime(p.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {p.status === PaymentStatus.Refunded || p.refundedAmount > 0
                      ? ` · ${formatToman(p.refundedAmount)} برگشت داده شد`
                      : ""}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{formatToman(p.amount)}</span>
              </div>
            ))}
            {receivedResult.hasNext && paymentsShown < 100 ? (
              <button
                type="button"
                disabled={received.isFetching}
                onClick={() => setPaymentsShown((n) => Math.min(100, n + PAYMENTS_STEP * 2))}
                className="px-4 py-2.5 text-center text-xs font-semibold text-primary disabled:opacity-50"
              >
                بیشتر
              </button>
            ) : null}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold text-foreground-muted">
          پرداخت‌نشده {unpaid.length ? `· ${unpaid.length} مورد · ${formatToman(unpaidTotal)} تومان` : ""}
        </h2>
        {issued.isLoading || partial.isLoading || refundedRemainder.isLoading ? (
          <DashboardSkeleton cards={1} rows={2} />
        ) : unpaid.length === 0 ? (
          <p className="rounded-[16px] bg-background-secondary px-4 py-4 text-sm text-foreground-muted">
            همه‌ی نوبت‌های انجام‌شده پرداخت شده‌اند.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
            {unpaid.map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => setPaying(inv)}
                className="flex items-center gap-3 px-4 py-3 text-right transition-colors hover:bg-surface-hover"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">
                    {inv.customerName || "مشتری"} · <span className="tabular-nums">{formatToman(inv.outstandingAmount)} تومان مانده</span>
                  </span>
                  <span className="block truncate text-xs text-foreground-muted">
                    {inv.appointmentStartTime
                      ? `نوبت ${formatSalonDateTime(inv.appointmentStartTime, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`
                      : inv.issuedAt
                        ? formatSalonDate(inv.issuedAt, { weekday: "long", day: "numeric", month: "long" })
                        : ""}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-primary">دریافت</span>
                <CaretLeftIcon size={16} className="shrink-0 text-foreground-muted" />
              </button>
            ))}
          </div>
        )}
      </section>

      <PanelListGroup>
        <PanelListRow href={RouteAddress.DASHBOARD.PAYOUTS} icon={HandCoinsIcon} label="تسویه پرسنل" />
        <PanelListRow href={RouteAddress.DASHBOARD.REPORTS} icon={ChartLineIcon} label="گزارش عملکرد" />
      </PanelListGroup>

      <BottomSheet open={!!paying} onClose={() => setPaying(null)}>
        {paying ? (
          <PaymentStep
            appointmentId={paying.appointmentId ?? null}
            invoice={paying}
            fallbackAmount={paying.outstandingAmount ?? 0}
            title={paying.customerName || "نوبت انجام‌شده"}
            onDone={() => setPaying(null)}
            onToast={setToast}
          />
        ) : null}
      </BottomSheet>

      <DashboardToast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardPage>
  );
}
