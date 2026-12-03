"use client";

import { useQueryAdminConversions } from "@/services/domains/admin/hooks/useQueryAdminPlatformReports";
import { APP_LOCALE } from "@/shared/utils/locale";
import { formatSalonDate } from "@/shared/utils/salonTime";

const metrics = [
  { key: "activatedAccounts", label: "فعال‌سازی اولیهٔ حساب" },
  { key: "onlineBookings", label: "رزرو آنلاین ثبت‌شده" },
  { key: "verifiedOnlineDeposits", label: "بیعانهٔ آنلاین تأییدشده" },
  { key: "paidSubscriptions", label: "اشتراک پرداخت‌شده" },
] as const;

export function ConversionsTab({ from, to }: { from: string; to: string }) {
  const result = useQueryAdminConversions({ from: from || undefined, to: to || undefined });
  const report = result.data?.data;
  if (result.isError) return <p role="alert" className="text-sm text-error">گزارش دریافت نشد. بازهٔ تاریخ باید معتبر و حداکثر 93 روز باشد.</p>;
  if (!report) return <p role="status" className="text-sm text-foreground-muted">در حال دریافت گزارش…</p>;
  return (
    <section className="space-y-4">
      <div className="text-sm text-foreground-muted">
        <p>{formatSalonDate(`${report.from}T00:00:00Z`)} تا {formatSalonDate(`${report.to}T00:00:00Z`)}</p>
        <p>منبع این اعداد سوابق سامانه است و همهٔ ورودی‌ها را پوشش می‌دهد. شمار فعال‌سازی از زمان اضافه‌شدن ثبت اولین تأیید پیامکی محاسبه می‌شود.</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {metrics.map(({ key, label }) => (
          <div key={key} className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm text-foreground-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{report[key].toLocaleString(APP_LOCALE)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
