"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "@/services/common/http/axios-instance";

type Bundle = { units: number; priceRial: number; enabled: boolean };
type Template = { kind: string; title: string; providerKey: string; units: number; enabled: boolean };
type Settings = { package: Bundle; templates: Template[]; supportedKinds: string[] };

const endpoint = "/api/admin/salon-sms";
const key = ["admin-salon-sms"];
const input = "w-full rounded-lg border border-border bg-background px-3 py-2";
const button = "rounded-xl bg-primary px-4 py-2 font-semibold text-white disabled:opacity-50";

function PackageForm({ bundle }: { bundle: Bundle }) {
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: (updated: Bundle) => axios.put(endpoint + "/package", updated),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  const [enabled, setEnabled] = useState(bundle.enabled);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    save.mutate({ units: Number(values.get("units")), priceRial: Number(values.get("price")) * 10, enabled });
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl bg-background-secondary p-4">
      <h2 className="font-bold">بسته شارژ</h2>
      <label className="block">تعداد واحد<input className={input} type="number" name="units" min="1" max="100000" defaultValue={bundle.units} required /></label>
      <label className="block">قیمت بسته (تومان)<input className={input} type="number" name="price" min="100" max="400000000" defaultValue={bundle.priceRial / 10} required /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> فعال‌سازی خرید و ارسال پیامک سالن‌ها</label>
      {!bundle.enabled && enabled && <p className="text-sm text-foreground-muted">پس از ذخیره، ارسال جدید از طریق الگوهای فعال و اعتبار خریداری‌شدهٔ سالن‌ها انجام می‌شود.</p>}
      <button className={button} disabled={save.isPending}>ذخیره بسته</button>
      {save.isError && <p role="alert">ذخیره بسته انجام نشد.</p>}
      {save.isSuccess && <p role="status">تنظیمات بسته ذخیره شد.</p>}
    </form>
  );
}

function TemplateForm({ kind, template }: { kind: string; template?: Template }) {
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: (updated: Omit<Template, "kind">) => axios.put(endpoint + "/templates/" + kind, updated),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    save.mutate({
      title: String(values.get("title")).trim(),
      providerKey: String(values.get("providerKey")).trim(),
      units: Number(values.get("units")),
      enabled: values.has("enabled"),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block">عنوان برای سالن‌دار<input className={input} name="title" defaultValue={template?.title} maxLength={100} required /></label>
      <label className="block">کلید الگوی تأییدشده در پیام‌رسان<input dir="ltr" className={input} name="providerKey" defaultValue={template?.providerKey} pattern="[A-Za-z0-9]{3,30}" required /></label>
      <label className="block">واحد هر ارسال<input className={input} type="number" name="units" min="1" max="20" defaultValue={template?.units ?? 2} required /></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={template?.enabled} /> قابل انتخاب برای سالن‌دار</label>
      <button className={button} disabled={save.isPending}>ذخیره الگو</button>
      {save.isError && <p role="alert">ذخیره الگو انجام نشد.</p>}
      {save.isSuccess && <p role="status">الگو ذخیره شد.</p>}
    </form>
  );
}

type Unconfirmed = { publicId: string; salonId: number; kind: string; chargedUnits: number; providerTraceId: number };

function UnconfirmedMessages() {
  const cache = useQueryClient();
  const reviewKey = [...key, "unconfirmed"];
  const [confirmId, setConfirmId] = useState<string>();
  const result = useQuery({
    queryKey: reviewKey,
    queryFn: async ({ signal }) =>
      (await axios.get<unknown, { data: Unconfirmed[] }>(endpoint + "/unconfirmed", { signal })).data,
  });
  const credit = useMutation({
    mutationFn: (id: string) => axios.post(endpoint + "/unconfirmed/" + id + "/return-credit"),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: reviewKey });
      setConfirmId(undefined);
    },
  });

  return (
    <section className="space-y-3 rounded-2xl bg-background-secondary p-4">
      <h2 className="font-bold">ارسال‌های نیازمند بررسی</h2>
      {result.isPending && <p role="status">در حال دریافت ارسال‌ها…</p>}
      {result.isError && <p role="alert">دریافت ارسال‌ها انجام نشد.</p>}
      {result.data?.length === 0 && <p>ارسالی برای بررسی وجود ندارد.</p>}
      {result.data?.map((message) => (
        <div className="space-y-2 border-b border-border py-3" key={message.publicId}>
          <p>سالن {message.salonId} · {message.chargedUnits} واحد · شناسه درخواست {message.providerTraceId}</p>
          <p dir="ltr" className="text-sm">{message.kind}</p>
          {confirmId === message.publicId ? (
            <div className="space-y-2">
              <p>آیا بررسی کردی که پیام‌رسان بابت این ارسال هزینه‌ای نگرفته است؟</p>
              <button type="button" className={button} disabled={credit.isPending} onClick={() => credit.mutate(message.publicId)}>تأیید بازگشت اعتبار</button>
              <button type="button" className="ms-3" disabled={credit.isPending} onClick={() => setConfirmId(undefined)}>انصراف</button>
              {credit.isError && <p role="alert">بازگشت اعتبار انجام نشد.</p>}
            </div>
          ) : (
            <button type="button" className="text-primary underline" onClick={() => { credit.reset(); setConfirmId(message.publicId); }}>بازگرداندن اعتبار</button>
          )}
        </div>
      ))}
    </section>
  );
}


export default function AdminSalonSmsPage() {
  const [kind, setKind] = useState("");
  const result = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await axios.get<unknown, { data: Settings }>(endpoint, { signal })).data,
  });
  if (result.isPending) return <p role="status">در حال دریافت تنظیمات…</p>;
  if (result.isError) return <p role="alert">دریافت تنظیمات انجام نشد. <button onClick={() => void result.refetch()}>تلاش دوباره</button></p>;

  const { package: bundle, templates, supportedKinds } = result.data;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">تنظیمات پیامک سالن‌ها</h1>
      <PackageForm bundle={bundle} />
      <UnconfirmedMessages />
      <section className="space-y-3 rounded-2xl bg-background-secondary p-4">
        <h2 className="font-bold">الگوهای قابل انتخاب</h2>
        <label className="block">رویداد ارسال
          <select className={input} value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="">انتخاب رویداد</option>
            {supportedKinds.map((value) => {
              const template = templates.find((item) => item.kind === value);
              return <option key={value} value={value}>{template ? template.title + " · " : ""}{value}</option>;
            })}
          </select>
        </label>
        {kind && <TemplateForm key={kind} kind={kind} template={templates.find((template) => template.kind === kind)} />}
      </section>
    </div>
  );
}
