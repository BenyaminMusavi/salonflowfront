"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { cancellationPolicies } from "@/services/domains/cancellation-policies/cancellationPolicies.service";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { formatPercent } from "@/shared/utils/percent";

export function SalonPolicySelect({ offeringId }: { offeringId?: string }) {
  const salonId = useSalonContextStore((s) => s.salonId);
  const client = useQueryClient();
  const key = ["salon-cancellation-policies", salonId];
  const list = useQuery({ queryKey: [...key, "list"], queryFn: () => cancellationPolicies.list(false), enabled: !!salonId });
  const settings = useQuery({ queryKey: [...key, "settings"], queryFn: cancellationPolicies.settings, enabled: !!salonId });
  const save = useMutation({
    mutationFn: (id: string) => cancellationPolicies.select(id || null, offeringId),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  const selected = offeringId
    ? settings.data?.offerings?.find((entry) => entry.offeringId === offeringId)?.policyId
    : settings.data?.salonPolicyId;
  const current = list.data?.find((policy) => policy.policyId === selected)
    ?? (offeringId ? list.data?.find((policy) => policy.policyId === settings.data?.salonPolicyId) : undefined)
    ?? list.data?.find((policy) => policy.isDefault);

  return (
    <div className="grid gap-2 rounded-2xl bg-surface-hover p-3 text-sm">
      <label className="grid gap-2">
        {offeringId ? "سیاست لغو این خدمت" : "سیاست پیش‌فرض لغو سالن"}
        <select value={selected ?? ""} disabled={!list.isSuccess || !settings.isSuccess || save.isPending}
          className="rounded-xl border border-input-border bg-input p-2" onChange={(e) => save.mutate(e.target.value)}>
          <option value="">{offeringId ? "سیاست پیش‌فرض سالن" : "سیاست پیش‌فرض صفا"}</option>
          {selected && !list.data?.some((policy) => policy.policyId === selected) && <option value={selected}>سیاست انتخاب‌شده در دسترس نیست</option>}
          {(list.data ?? []).map((policy) => (
            <option key={policy.policyId} value={policy.policyId} disabled={!policy.isActive}>{policy.persianTitle}</option>
          ))}
        </select>
      </label>
      {current && <p className="text-xs text-foreground-muted">
        {current.freeHours > 0
          ? `لغو رایگان تا ${current.freeHours} ساعت قبل · جریمهٔ لغو دیرهنگام ${formatPercent(current.latePercent)}`
          : "لغو بدون جریمه"}
        {" · "}جریمهٔ مراجعه‌نکردن {formatPercent(current.noShowPercent)}
        {" · "}حداقل بیعانه {formatPercent(current.minimumDepositPercent)}
        {" · "}مهلت مراجعه {current.graceMinutes} دقیقه
      </p>}
      {(!list.isSuccess || !settings.isSuccess) && (list.isError || settings.isError ? (
        <button type="button" className="text-right text-error" onClick={() => { void list.refetch(); void settings.refetch(); }}>
          دریافت سیاست‌ها ممکن نشد. تلاش مجدد
        </button>
      ) : <p role="status">در حال دریافت سیاست‌ها…</p>)}
      {save.isPending && <p role="status">در حال ذخیره…</p>}
      {save.isError && <p role="alert" className="text-error">{getApiErrorMessage(save.error, "ذخیرهٔ سیاست ممکن نشد.")}</p>}
    </div>
  );
}
