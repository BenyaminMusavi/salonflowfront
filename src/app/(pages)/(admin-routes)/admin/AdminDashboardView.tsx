"use client";

import {
  StorefrontIcon,
  ChatCircleTextIcon,
  ChatCenteredDotsIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useQueryAdminDashboardSummary } from "@/services/domains/admin/hooks/useQueryAdminDashboardSummary";
import { RouteAddress } from "@/shared/data/routeAddress";
import { AdminKpiCard } from "./_components/AdminKpiCard";

function KpiSkeleton() {
  return (
    <div className="h-[78px] animate-pulse rounded-xl border border-border bg-surface" />
  );
}

export default function AdminDashboardView() {
  const { data, isLoading, isError } = useQueryAdminDashboardSummary();
  const summary = data?.data;
  const routes = RouteAddress.ADMIN;
  const health = [
    ["سالن تأییدشده بدون خدمت آنلاین", summary?.salonsWithoutOnlineServices, routes.SALONS],
    ["خدمت آنلاین بدون متخصص فعال در شعبه", summary?.onlineServicesWithoutStaff, routes.SALONS],
    ["رزرو با مهلت پرداخت منقضی‌شده", summary?.expiredPaymentHolds, routes.APPOINTMENTS],
    ["نوبت تعیین‌تکلیف‌نشده بیش از ۲۴ ساعت پس از پایان", summary?.unresolvedAppointments, routes.APPOINTMENTS],
    ["پرداخت نامشخص یا نیازمند بررسی", summary?.paymentsNeedingReview, routes.CUSTOMER_MONEY],
    ["استرداد معطل بیش از ۲۴ ساعت", summary?.refundsPendingOverDay, routes.CUSTOMER_MONEY],
    ["پیامک ناموفق پس از آخرین تلاش در ۲۴ ساعت گذشته", summary?.failedSmsLastDay, routes.SALON_SMS],
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-bold text-foreground">داشبورد</h1>
        <p className="mt-1 text-xs text-foreground-muted">
          نمای کلی از کارهای در انتظار پلتفرم.
        </p>
      </div>

      {isError ? (
        <p className="rounded-xl border border-error-border bg-error-background px-4 py-3 text-xs font-medium text-error">
          دریافت اطلاعات داشبورد با خطا مواجه شد.
        </p>
      ) : null}

      {!isError && (summary || isLoading) && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isLoading ? (
          <>
            <KpiSkeleton />
            <KpiSkeleton />
            <KpiSkeleton />
            <KpiSkeleton />
          </>
        ) : (
          <>
            <AdminKpiCard
              title="سالن‌های در انتظار تأیید"
              value={summary?.pendingSalons ?? 0}
              icon={StorefrontIcon}
              tone="warning"
              href={RouteAddress.ADMIN.SALONS_PENDING}
            />
            <AdminKpiCard
              title="نظرات در انتظار تأیید"
              value={summary?.pendingReviews ?? 0}
              icon={ChatCircleTextIcon}
              tone="warning"
              href={RouteAddress.ADMIN.REVIEWS}
            />
            <AdminKpiCard
              title="پاسخ‌های در انتظار تأیید"
              value={summary?.pendingReplies ?? 0}
              icon={ChatCenteredDotsIcon}
              tone="warning"
              href={RouteAddress.ADMIN.REVIEWS}
            />
            <AdminKpiCard
              title="گزارش‌های باز"
              value={summary?.openReports ?? 0}
              icon={WarningIcon}
              tone="error"
              href={RouteAddress.ADMIN.REPORTS}
            />
          </>
        )}
      </div>}
      {!isError && summary && <section className="space-y-3" aria-label="وضعیت عملیاتی">
        <h2 className="font-bold">وضعیت عملیاتی</h2>
        <p className="text-xs text-foreground-muted">برای بررسی هر مورد، بخش مرتبط را باز کنید. خط تیره یعنی آمار هنوز در دسترس نیست.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {health.map(([title, value, href]) => (
            <AdminKpiCard key={title} title={title} value={value ?? "—"} href={href}
              icon={WarningIcon} tone={value ? "warning" : "default"} />
          ))}
        </div>
      </section>}
    </div>
  );
}
