"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import adminService from "@/services/domains/admin/admin.service";
import type { SeoCacheStatus } from "@/services/domains/admin/types/admin.type";
import { RouteAddress } from "@/shared/data/routeAddress";
import { formatSalonDayTime } from "@/shared/utils/salonTime";
import { APP_LOCALE } from "@/shared/utils/locale";

const filters = [
  { status: "exhausted", label: "متوقف‌شده" },
  { status: "pending", label: "در انتظار" },
  { status: "processing", label: "در حال ارسال" },
] as const;
const queryKey = ["admin-seo-cache"];
const button = "rounded-lg border border-input-border px-3 py-2 text-sm font-bold disabled:opacity-60";

export default function SeoCacheView() {
  const [status, setStatus] = useState<SeoCacheStatus>("exhausted");
  const [page, setPage] = useState(1);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const queryClient = useQueryClient();
  const result = useQuery({
    queryKey: [...queryKey, status, page],
    queryFn: () => adminService.getSeoCacheWork(status, page),
    refetchInterval: 15_000,
  });
  const retry = useMutation({
    mutationFn: (id: string) => adminService.retrySeoCacheWork(id),
    onSuccess: async () => {
      setConfirmId(null);
      setMessage("درخواست دوباره در صف قرار گرفت.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: async () => {
      setConfirmId(null);
      setMessage("");
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const data = result.data?.data;

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">صف پاک‌سازی کش سئو</h1>
      <div aria-label="وضعیت درخواست‌ها" className="flex flex-wrap gap-2">
        {filters.map((filter) => (
          <button key={filter.status} type="button" className={button}
            aria-pressed={status === filter.status}
            disabled={retry.isPending}
            onClick={() => {
              setStatus(filter.status);
              setPage(1);
              setConfirmId(null);
              setMessage("");
              retry.reset();
            }}>
            {filter.label}
          </button>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      {retry.isError && <p role="alert" className="text-error">بازفرستادن انجام نشد. وضعیت درخواست را دوباره بررسی کنید.</p>}
      {result.isPending && <p role="status">در حال دریافت صف…</p>}
      {result.isError && <p role="alert" className="text-error">صف پاک‌سازی دریافت نشد.</p>}
      {data && !data.items.length && <p>درخواستی با این وضعیت وجود ندارد.</p>}
      <ul className="space-y-3">
        {data?.items.map((item) => (
          <li key={item.id} className="space-y-2 rounded-xl border border-input-border p-4">
            <Link href={RouteAddress.SALONS.BY_USERNAME(item.username)} className="font-bold text-primary" dir="ltr">
              /s/{item.username}
            </Link>
            <p className="text-sm text-foreground-muted">
              تلاش ناموفق {item.failedAttempts.toLocaleString(APP_LOCALE)}
              {status === "processing" && item.leaseUntil && ` · مهلت ارسال ${formatSalonDayTime(item.leaseUntil)}`}
              {status === "pending" && item.dueAt && ` · موعد ارسال ${formatSalonDayTime(item.dueAt)}`}
            </p>
            {item.previousUsername && <p className="text-sm">نشانی قبلی <bdi dir="ltr">/s/{item.previousUsername}</bdi></p>}
            {status === "exhausted" && (confirmId === item.id ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm">این درخواست دوباره در صف قرار بگیرد؟</span>
                <button type="button" className={button} disabled={retry.isPending} onClick={() => retry.mutate(item.id)}>تأیید</button>
                <button type="button" disabled={retry.isPending} onClick={() => setConfirmId(null)}>انصراف</button>
              </div>
            ) : (
              <button type="button" className={button} disabled={retry.isPending} onClick={() => setConfirmId(item.id)}>بازفرستادن</button>
            ))}
          </li>
        ))}
      </ul>
      {(page > 1 || data?.hasNext) && (
        <nav aria-label="صفحه‌بندی درخواست‌ها" className="flex gap-2">
          {page > 1 && <button type="button" className={button} disabled={retry.isPending} onClick={() => { setConfirmId(null); setPage(page - 1); }}>صفحهٔ قبل</button>}
          {data?.hasNext && <button type="button" className={button} disabled={retry.isPending} onClick={() => { setConfirmId(null); setPage(page + 1); }}>صفحهٔ بعد</button>}
        </nav>
      )}
    </section>
  );
}
