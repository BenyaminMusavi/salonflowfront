"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { TResponse } from "@/services/common/data-types/SharedDataTypes";
import { formatSalonDayTime } from "@/shared/utils/salonTime";

type Job = {
  key: string; title: string; enabled: boolean; version: number; field: string | null;
  value: number | null; minimum: number | null; maximum: number | null; running: boolean;
  nextUtc: string | null; startedUtc: string | null; finishedUtc: string | null;
  processed: number | null; errors: number | null; lastError: string | null; lastErrorUtc: string | null;
};
const key = ["admin-jobs"];
const url = API_ADDRESS.ADMIN.JOBS;
const button = "rounded-xl border border-input-border px-4 py-2 text-sm font-semibold disabled:opacity-50";
const time = (date?: string | null) => date ? formatSalonDayTime(date, { relative: true }) : "—";
const number = (n?: number | null) => n == null ? "—" : n.toLocaleString("fa-IR");

function JobCard({ job }: { job: Job }) {
  const client = useQueryClient();
  const [edit, setEdit] = useState<Job | null>(null);
  const [message, setMessage] = useState("");
  const save = useMutation({
    mutationFn: ({ enabled, value, version }: Job) =>
      axiosInstance.put(url + "/" + encodeURIComponent(job.key), { enabled, value, version }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: key });
      setEdit(null);
      setMessage("ذخیره شد. تغییرات از اجرای بعدی اعمال می‌شود.");
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 409) {
        setMessage("تنظیمات تغییر کرده است. دوباره ویرایش کنید.");
        setEdit(null);
        void client.invalidateQueries({ queryKey: key });
      } else setMessage("ذخیره انجام نشد. مقدار و اتصال را بررسی کنید.");
    },
  });
  const status = job.running ? "در حال اجرا" : !job.enabled ? "غیرفعال" : job.errors ? "دارای خطا" : job.finishedUtc ? "موفق" : "منتظر اولین اجرا";
  return (
    <article className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{job.title}</h2>
        <span className={"rounded-full bg-background-secondary px-3 py-1 text-xs " + (job.errors ? "text-error" : "text-foreground")}>{status}</span>
      </header>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-foreground-muted">آخرین اجرا</dt><dd>{time(job.startedUtc)}</dd></div>
        <div><dt className="text-foreground-muted">اجرای بعدی</dt><dd>{time(job.nextUtc)}</dd></div>
        <div><dt className="text-foreground-muted">پردازش موفق</dt><dd>{number(job.processed)}</dd></div>
        <div><dt className="text-foreground-muted">خطا در آخرین اجرا</dt><dd>{number(job.errors)}</dd></div>
      </dl>
      {job.lastError && <p className="break-words text-xs text-error">آخرین خطا · {time(job.lastErrorUtc)} · {job.lastError}</p>}
      {edit ? (
        <form className="space-y-3 border-t border-border pt-3" onSubmit={(event) => {
          event.preventDefault();
          if (!edit.enabled && job.enabled && !window.confirm("اجرای خودکار «" + job.title + "» متوقف شود؟")) return;
          if (job.key === "log-retention-purge" && (edit.value ?? 0) < (job.value ?? 0) &&
              !window.confirm("گزارش‌های قدیمی‌تر از بازه جدید در اجرای بعد حذف می‌شوند. ادامه می‌دهید؟")) return;
          save.mutate(edit);
        }}>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={edit.enabled} onChange={e => setEdit({ ...edit, enabled: e.target.checked })} />
            اجرای خودکار فعال باشد
          </label>
          {job.field && <label className="grid gap-1 text-sm">{job.field}
            <input type="number" required dir="ltr" min={job.minimum ?? undefined} max={job.maximum ?? undefined}
              value={edit.value ?? ""} className="w-full rounded-xl border border-input-border bg-background p-2"
              onChange={e => setEdit({ ...edit, value: e.target.value === "" ? null : Number(e.target.value) })} />
            <span className="text-xs text-foreground-muted">از {number(job.minimum)} تا {number(job.maximum)}</span>
          </label>}
          {job.key === "automatic-appointment-check-in" && <p className="text-xs">زمان را بیشتر از کوتاه‌ترین نوبت انتخاب نکنید. این تنظیم برای رزرو آنلاین، حضوری و تلفنی است.</p>}
          {job.key === "automatic-appointment-closure" && <p className="text-xs">تکمیل خودکار نوبت‌های واجد شرایط می‌تواند پرداخت حضوری فرضی ثبت کند.</p>}
          <div className="flex gap-2">
            <button className={button + " bg-primary text-primary-foreground"} disabled={save.isPending}>ذخیره</button>
            <button type="button" className={button} disabled={save.isPending} onClick={() => setEdit(null)}>انصراف</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
          <span>{job.field ? job.field + " · " + number(job.value) : job.enabled ? "فعال" : "غیرفعال"}</span>
          <button type="button" className={button} onClick={() => { setMessage(""); setEdit(job); }}>ویرایش</button>
        </div>
      )}
      {message && <p role="status" className="text-sm">{message}</p>}
    </article>
  );
}

export default function JobsPage() {
  const query = useQuery({
    queryKey: key,
    queryFn: () => axiosInstance.get<unknown, TResponse<Job[]>>(url),
    refetchInterval: 30_000,
  });
  const jobs = query.data?.data ?? [];
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">تنظیمات جاب‌ها</h1>
        <button type="button" className={button} disabled={query.isFetching} onClick={() => void query.refetch()}>به‌روزرسانی</button>
      </div>
      <p className="text-sm text-foreground-muted">تنظیمات برای همه سالن‌ها اعمال می‌شود. آمار آخرین اجرای هر جاب هر ۳۰ ثانیه به‌روز می‌شود. زمان‌ها به وقت تهران هستند.</p>
      {query.isLoading ? <p role="status">در حال دریافت جاب‌ها…</p> : query.isError ?
        <p role="alert">دریافت وضعیت جاب‌ها ناموفق بود. دوباره تلاش کنید.</p> : !jobs.length ? <p>جابی ثبت نشده است.</p> : null}
      <div className="grid gap-4 xl:grid-cols-2">{jobs.map(job => <JobCard job={job} key={job.key} />)}</div>
    </section>
  );
}
