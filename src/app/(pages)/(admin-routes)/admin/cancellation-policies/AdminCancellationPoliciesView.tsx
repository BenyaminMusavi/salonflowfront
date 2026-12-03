"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/shared/components/primitives/button/Button";
import { cancellationPolicies, type PolicyChanges } from "@/services/domains/cancellation-policies/cancellationPolicies.service";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";

const queryKey = ["admin-cancellation-policies"];
const initial: PolicyChanges = {
  persianTitle: "", englishTitle: "", description: "", freeHours: 0, latePercent: 0,
  noShowPercent: 0, minimumDepositPercent: 0, graceMinutes: 0, isDefault: false, isActive: true, displayOrder: 0,
};
const metrics = [
  { field: "freeHours", label: "مهلت لغو رایگان (ساعت)", max: 720 },
  { field: "latePercent", label: "جریمهٔ لغو دیرهنگام (درصد)", max: 100 },
  { field: "noShowPercent", label: "جریمهٔ مراجعه‌نکردن (درصد)", max: 100 },
  { field: "minimumDepositPercent", label: "حداقل بیعانه (درصد قیمت)", max: 100 },
  { field: "graceMinutes", label: "مهلت مراجعه (دقیقه)", max: 1440 },
  { field: "displayOrder", label: "ترتیب نمایش" },
] as const;
const inputClass = "rounded-xl border border-input-border bg-input p-2 text-foreground";

export default function AdminCancellationPoliciesView() {
  const client = useQueryClient();
  const policies = useQuery({ queryKey, queryFn: () => cancellationPolicies.list(true) });
  const [validationError, setValidationError] = useState("");
  const [editor, setEditor] = useState<{ id?: string; values: PolicyChanges } | null>(null);
  const save = useMutation({
    mutationFn: (draft: NonNullable<typeof editor>) => cancellationPolicies.save(draft.values, draft.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey });
      setEditor(null);
    },
  });
  const open = (draft: typeof editor) => {
    save.reset();
    setValidationError("");
    setEditor(draft);
  };
  const change = (values: Partial<PolicyChanges>) => setEditor((draft) => draft && ({
    ...draft, values: { ...draft.values, ...values },
  }));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editor || save.isPending) return;
    const { persianTitle, englishTitle, freeHours, latePercent, noShowPercent, isDefault, isActive } = editor.values;
    const error = !persianTitle.trim() || !englishTitle.trim()
      ? "هر دو عنوان فارسی و انگلیسی را وارد کنید."
      : noShowPercent < latePercent
        ? "جریمهٔ مراجعه‌نکردن باید دست‌کم برابر با جریمهٔ لغو دیرهنگام باشد."
        : freeHours === 0 && latePercent > 0
          ? "برای جریمهٔ لغو دیرهنگام، مهلت لغو را مشخص کنید."
          : isDefault && !isActive ? "سیاست پیش‌فرض باید فعال باشد." : "";
    setValidationError(error);
    if (!error) save.mutate(editor);
  };

  return (
    <main className="grid gap-4 p-4">
      <h1 className="text-xl font-bold">سیاست‌های لغو و مراجعه‌نکردن</h1>
      <Button type="button" className="justify-self-start" disabled={save.isPending} onClick={() => open({ values: initial })}>
        افزودن سیاست
      </Button>
      {editor && <form onSubmit={submit} className="grid gap-3 rounded-2xl bg-surface p-4">
        <h2 className="font-bold">{editor.id ? "ویرایش سیاست" : "سیاست جدید"}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">عنوان فارسی
            <input className={inputClass} required maxLength={100} value={editor.values.persianTitle}
              onChange={(e) => change({ persianTitle: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm">عنوان انگلیسی
            <input className={inputClass} dir="ltr" required maxLength={100} value={editor.values.englishTitle}
              onChange={(e) => change({ englishTitle: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm sm:col-span-2">توضیحات
            <textarea className={inputClass} maxLength={2000} value={editor.values.description}
              onChange={(e) => change({ description: e.target.value })} />
          </label>
          {metrics.map(({ field, label, ...limits }) => (
            <label key={field} className="grid gap-1 text-sm">{label}
              <input className={inputClass} dir="ltr" type="number" min={0}
                max={"max" in limits ? limits.max : undefined} step={field.endsWith("Percent") ? 0.01 : 1}
                value={editor.values[field]} onChange={(e) => change({ [field]: Number(e.target.value) })} />
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={editor.values.isActive} onChange={(e) => change({ isActive: e.target.checked })} /> فعال
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={editor.values.isDefault} onChange={(e) => change({ isDefault: e.target.checked })} /> پیش‌فرض صفا
        </label>
        {validationError && <p role="alert" className="text-sm text-error">{validationError}</p>}
        {save.isError && <p role="alert" className="text-sm text-error">{getApiErrorMessage(save.error, "ذخیرهٔ سیاست ممکن نشد.")}</p>}
        <div className="flex gap-2">
          <Button type="submit" isLoading={save.isPending}>انتشار سیاست</Button>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={() => open(null)}>انصراف</Button>
        </div>
      </form>}
      {policies.isPending && <p role="status">در حال دریافت سیاست‌ها…</p>}
      {policies.isError && <Button type="button" variant="outline" onClick={() => void policies.refetch()}>دریافت دوبارهٔ سیاست‌ها</Button>}
      {policies.data?.length === 0 && <p>سیاستی ثبت نشده است.</p>}
      {policies.data?.map(({ policyId, versionId, ...values }) => (
        <div key={policyId} className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-4">
          <div>
            <p className="font-semibold">{values.persianTitle}</p>
            <p className="text-xs text-foreground-muted">{values.isActive ? "فعال" : "غیرفعال"}{values.isDefault ? " · پیش‌فرض صفا" : ""}</p>
          </div>
          <Button type="button" variant="outline" disabled={save.isPending}
            onClick={() => open({ id: policyId, values: { ...values, englishTitle: values.englishTitle ?? "", description: values.description ?? "" } })}>ویرایش</Button>
        </div>
      ))}
    </main>
  );
}
