"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "@/services/common/http/axios-instance";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { DashboardPage, DashboardPageHeader } from "../../_components";
import { OwnerOnly } from "../../_components/OwnerOnly";

interface Template { kind: string; title: string; units: number }
interface Summary {
  balanceUnits: number;
  selectedKinds: string[];
  package: { units: number; priceRial: number; enabled: boolean };
  templates: Template[];
  topUps: { id: string; units: number; priceRial: number; paidAt: string }[];
  messages: { publicId: string; kind: string; status: number; chargedUnits: number | null; creditReturnedAt: string | null; createdAt: string; providerMessageId: number | null }[];
}

const endpoint = "/api/salon/sms";
const number = new Intl.NumberFormat("fa-IR");
const date = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const displayDate = (value: string) => date.format(new Date(value.endsWith("Z") ? value : value + "Z"));
const statuses: Record<number, string> = { 1: "در صف", 2: "در حال ارسال", 3: "پذیرفته‌شده توسط پیام‌رسان", 4: "نیازمند بررسی", 5: "ارسال نشده" };
const button = "rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50";

function SmsSettings({ salonId }: { salonId: string }) {
  const key = ["salon-sms", salonId];
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<string[]>();
  const result = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await axios.get<unknown, { data: Summary }>(endpoint, { signal })).data,
  });
  const save = useMutation({
    mutationFn: (kinds: string[]) => axios.put(endpoint + "/selection", { kinds }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      setDraft(undefined);
    },
  });
  const topUp = useMutation({
    mutationFn: async (bundle: Summary["package"]) => (await axios.post<unknown, { data: { redirectUrl: string } }>(endpoint + "/top-ups", { units: bundle.units, priceRial: bundle.priceRial })).data,
    onError: () => { void result.refetch(); },
    onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
  });

  if (result.isPending) return <p role="status">در حال دریافت تنظیمات پیامک…</p>;
  if (result.isError) return <p role="alert">دریافت تنظیمات پیامک انجام نشد. <button onClick={() => void result.refetch()}>تلاش دوباره</button></p>;

  const { balanceUnits, selectedKinds, templates, messages, topUps, package: bundle } = result.data;
  const selected = (draft ?? selectedKinds).filter((kind) => templates.some((template) => template.kind === kind));

  return (
    <>
      <section className="space-y-3 rounded-2xl bg-background-secondary p-4">
        <p>موجودی پیامک <strong>{number.format(balanceUnits)} واحد</strong></p>
        {balanceUnits < 10 && bundle.enabled && <p role="status" className="text-sm text-foreground-muted">موجودی کمتر از ۱۰ واحد است. برای ادامه ارسال می‌توانید بسته جدید بخرید.</p>}
        <p>بسته {number.format(bundle.units)} واحدی · {number.format(bundle.priceRial / 10)} تومان</p>
        <button className={button} disabled={!bundle.enabled || topUp.isPending} onClick={() => topUp.mutate(bundle)}>
          {topUp.isPending ? "در حال اتصال به درگاه…" : "خرید بسته"}
        </button>
        {!bundle.enabled && <p className="text-sm text-foreground-muted">خرید بسته فعلاً غیرفعال است.</p>}
        {topUp.isError && <p role="alert">خرید آغاز نشد. قیمت به‌روز بسته را بررسی و دوباره تلاش کنید.</p>}
      </section>

      <section className="space-y-3 rounded-2xl bg-background-secondary p-4">
        <h2 className="font-bold">پیامک‌های سالن</h2>
        {templates.length === 0 && <p>هنوز الگویی برای انتخاب فعال نشده است.</p>}
        {templates.map((template) => (
          <label key={template.kind} className="flex items-start gap-3 border-b border-border py-3">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-primary"
              checked={selected.includes(template.kind)}
              disabled={save.isPending}
              onChange={(event) => {
                save.reset();
                setDraft(event.target.checked ? [...selected, template.kind] : selected.filter((kind) => kind !== template.kind));
              }}
            />
            <span>
              <span className="block font-medium">{template.title} · {number.format(template.units)} واحدی</span>
              <span className="block text-sm text-foreground-muted">
                حدود {number.format(bundle.priceRial * template.units / bundle.units / 10)} تومان برای هر ارسال · تا {number.format(Math.floor(balanceUnits / template.units))} ارسال با موجودی فعلی
              </span>
            </span>
          </label>
        ))}
        <button className={button} disabled={!draft || save.isPending} onClick={() => save.mutate(selected)}>ذخیره انتخاب‌ها</button>
        {save.isError && <p role="alert">ذخیره انجام نشد. دوباره تلاش کنید.</p>}
        {save.isSuccess && !draft && <p role="status">انتخاب‌ها ذخیره شد.</p>}
      </section>

      <section className="space-y-3 rounded-2xl bg-background-secondary p-4">
        <h2 className="font-bold">ارسال‌های اخیر</h2>
        {!messages.length && <p>هنوز ارسالی از اعتبار پیامک این سالن ثبت نشده است.</p>}
        {messages.map((message) => (
          <div key={message.publicId} className="border-b border-border py-2 text-sm">
            <p>{templates.find((template) => template.kind === message.kind)?.title ?? message.kind}{message.chargedUnits === null ? "" : " · " + number.format(message.chargedUnits) + " واحد"}</p>
            <p className="text-foreground-muted">{message.creditReturnedAt ? "اعتبار برگشت داده شد" : statuses[message.status]} · {displayDate(message.createdAt)}</p>
          </div>
        ))}
      </section>
      <section className="space-y-3 rounded-2xl bg-background-secondary p-4">
        <h2 className="font-bold">شارژهای تأییدشده</h2>
        {!topUps.length && <p>هنوز شارژی ثبت نشده است.</p>}
        {topUps.map((order) => (
          <div className="border-b border-border py-2 text-sm" key={order.id}>
            <p>{number.format(order.units)} واحد · {number.format(order.priceRial / 10)} تومان</p>
            <p className="text-foreground-muted">{displayDate(order.paidAt)}</p>
          </div>
        ))}
      </section>
    </>
  );
}

export default function SalonSmsPage() {
  const salonId = useSalonContextStore((state) => state.salonPublicId);
  return (
    <OwnerOnly>
      <DashboardPage>
        <DashboardPageHeader title="پیامک‌های سالن" backHref="/dashboard/salon" />
        {salonId && <SmsSettings key={salonId} salonId={salonId} />}
      </DashboardPage>
    </OwnerOnly>
  );
}
