"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { customerMoney } from "@/services/domains/customer-money/customerMoney.service";
import { useMoneyAction } from "@/services/domains/customer-money/useMoneyAction";
import { MoneyActionButton, MoneyError } from "@/shared/components/composites/customer-money/MoneyControls";

export default function DigipayPreferenceCard({ salonId }: { salonId: string }) {
  const [acceptedVersion, setAcceptedVersion] = useState<string | null>(null);
  const action = useMoneyAction("owner");
  const client = useQueryClient();
  const key = ["digipay-preference", salonId];
  const query = useQuery({ queryKey: key, queryFn: () => customerMoney.preference(salonId) });
  const preference = query.data;
  const canAccept = preference?.available && preference.termsVersion && preference.terms;
  const save = (enabled: boolean) => void action.run(async () => {
    try {
      const saved = await customerMoney.savePreference(salonId, enabled, enabled ? acceptedVersion : null);
      if (!saved) throw new Error();
      client.setQueryData(key, saved);
      setAcceptedVersion(null);
    } finally {
      await client.invalidateQueries({ queryKey: key });
    }
  });

  return <section className="grid gap-3 rounded-2xl bg-surface-secondary p-4 text-sm">
    <h2 className="font-bold">اعتبار چندقسطه دیجی‌پی</h2>
    {query.isPending && <p>در حال دریافت وضعیت…</p>}
    {query.isError && <><MoneyError>دریافت وضعیت دیجی‌پی ناموفق بود.</MoneyError>
      <MoneyActionButton onClick={() => void query.refetch()}>تلاش دوباره</MoneyActionButton></>}
    {!query.isError && preference && <p>{preference.enabled ? "فعال برای سالن" : preference.available ? "غیرفعال برای سالن" : "در حال حاضر در دسترس نیست"}</p>}
    {!query.isError && !preference?.enabled && canAccept && <div className="grid gap-3">
      <p className="whitespace-pre-wrap leading-7">{preference.terms}</p>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={acceptedVersion === preference.termsVersion}
          onChange={(event) => setAcceptedVersion(event.target.checked ? preference.termsVersion : null)} />
        شرایط جاری دیجی‌پی را می‌پذیرم
      </label>
      <MoneyActionButton disabled={action.pending || query.isFetching || acceptedVersion !== preference.termsVersion} onClick={() => save(true)}>فعال‌سازی دیجی‌پی</MoneyActionButton>
    </div>}
    {!query.isError && preference?.enabled && <MoneyActionButton disabled={action.pending || query.isFetching} onClick={() => {
      if (window.confirm("پذیرش پرداخت دیجی‌پی برای این سالن غیرفعال شود؟")) save(false);
    }}>غیرفعال‌سازی دیجی‌پی</MoneyActionButton>}
    <MoneyError>{action.error}</MoneyError>
  </section>;
}
