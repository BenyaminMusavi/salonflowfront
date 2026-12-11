"use client";

import { useState } from "react";
import { Button } from "@/shared/components/primitives/button/Button";
import {
  useMutateNotifications,
  useQueryNotifications,
} from "@/services/domains/notifications/hooks";
import {
  DashboardCard,
  DashboardEmptyState,
  DashboardPage,
  DashboardPageHeader,
  DashboardSkeleton,
} from "../_components";
import { dashboardQuietButtonClass } from "../_components/buttonClasses";
import { formatSalonDayTime } from "@/shared/utils/salonTime";

export default function DashboardNotificationsView() {
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const query = useQueryNotifications({ pageSize: 30, page, unreadOnly });
  const notifications = query.data?.data?.items ?? [];
  const mutate = useMutateNotifications();

  return (
    <DashboardPage>
      <DashboardPageHeader
        title="اعلان‌ها"
        description="پیام‌های پنل سالن"
        action={
          <Button
            size="sm"
            variant="outline"
            className={dashboardQuietButtonClass}
            onClick={() => mutate.readAll.mutate()}
          >
            خواندن همه
          </Button>
        }
      />

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={unreadOnly} onChange={(event) => { setPage(1); setUnreadOnly(event.target.checked); }} />
        فقط خوانده‌نشده‌ها
      </label>
      {query.isLoading ? (
        <DashboardSkeleton cards={1} rows={4} />
      ) : query.isError ? (
        <DashboardEmptyState title="دریافت اعلان‌ها ناموفق بود" />
      ) : notifications.length === 0 ? (
        <DashboardEmptyState
          title={unreadOnly ? "در این صفحه اعلان خوانده‌نشده‌ای نیست" : "اعلانی وجود ندارد"}
          description={page > 1 ? "به صفحه قبلی برگردید." : "اعلان‌های جدید سالن اینجا نمایش داده می‌شوند."}
        />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <DashboardCard key={n.id} className="p-3">
              <p className="text-sm font-bold text-foreground">
                {n.title || "اعلان جدید"}
              </p>
              <p className="mt-1 text-xs text-foreground-muted">{n.body || "—"}</p>
              <div className="mt-2 flex items-center justify-between">
                <p className="text-[11px] text-foreground-muted">
                  {n.createdAt ? formatSalonDayTime(n.createdAt, { relative: true }) : ""}
                </p>
                {!n.readAt ? (
                  <Button size="sm" onClick={() => mutate.read.mutate(n.id)}>
                    خواندم
                  </Button>
                ) : (
                  <span className="text-[11px] text-primary">خوانده‌شده</span>
                )}
              </div>
            </DashboardCard>
          ))}
        </div>
      )}
      {(page > 1 || query.data?.data?.hasNext) && (
        <nav aria-label="صفحه‌های اعلان‌ها" className="flex items-center justify-between py-3 text-sm">
          <button className="min-h-11 px-3 disabled:opacity-40" disabled={page === 1} onClick={() => setPage(page - 1)}>قبلی</button>
          <span aria-live="polite">صفحه {page}</span>
          <button className="min-h-11 px-3 disabled:opacity-40" disabled={!query.data?.data?.hasNext} onClick={() => setPage(page + 1)}>بعدی</button>
        </nav>
      )}
    </DashboardPage>
  );
}
