"use client";

import { useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { customerMoney, type RefundCredit, type Withdrawal } from "@/services/domains/customer-money/customerMoney.service";
import { useMoneyAction } from "@/services/domains/customer-money/useMoneyAction";
import { normalizePhoneInput } from "@/shared/utils/phoneInput";
import { formatSalonDayTime } from "@/shared/utils/salonTime";
import { MoneyActionButton, MoneyError, moneyInputClass, rialLabel } from "./MoneyControls";
import { BankIdentityFields, emptyBankIdentity, validBankIdentity } from "./BankIdentityFields";

const bankLabels: Record<number, string> = {
  1: "در انتظار نتیجه بانک",
  2: "واریز انجام شد",
  3: "انتقال برگشت خورد",
  4: "انتقال لغو شد",
};

export function withdrawalLabel(row: Withdrawal) {
  if (row.bankState != null) return bankLabels[row.bankState] ?? "وضعیت بانک نامشخص است";
  return row.confirmedAtUtc ? "تأیید پیامکی انجام شد، در انتظار رسیدگی" : "در انتظار تأیید پیامکی";
}

function Credit({ credit }: { credit: RefundCredit }) {
  const client = useQueryClient();
  const [identity, setIdentity] = useState(emptyBankIdentity);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const action = useMoneyAction();
  const key = ["withdrawal", credit.id];
  const query = useQuery({ queryKey: key, queryFn: () => customerMoney.withdrawal(credit.id) });
  const request = query.data;
  const save = (task: () => Promise<Withdrawal | undefined>) => void action.run(async () => {
    try {
      const result = await task();
      if (!result) throw new Error();
      client.setQueryData(key, result);
      setIdentity(emptyBankIdentity);
      setCode("");
    } finally {
      await client.invalidateQueries({ queryKey: key });
    }
  });

  return <article className="grid gap-3 rounded-lg border border-border p-3 text-sm">
    <p className="font-bold">{rialLabel(credit.amountRial)} · {formatSalonDayTime(credit.creditedAtUtc)}</p>
    {request && <p>{withdrawalLabel(request)} · پایان شبا <bdi>{request.ibanLastFour}</bdi></p>}
    {request?.releasedAtUtc && <p>اعتبار دوباره برای برداشت در دسترس است.</p>}
    {query.isPending && <p>در حال دریافت وضعیت برداشت…</p>}
    {query.isError && <MoneyError>دریافت وضعیت برداشت ناموفق بود.</MoneyError>}
    {!query.isError && (request === null || request?.releasedAtUtc) && <details>
      <summary className="cursor-pointer text-primary">درخواست برداشت</summary>
      <form className="mt-3 grid gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!validBankIdentity(identity)) return;
        setSent(false);
        save(() => customerMoney.requestWithdrawal(credit.id, { ...identity, iban: `IR${identity.iban}` }));
      }}>
        <p>شبا و شماره موبایل تأییدشدهٔ حساب باید به نام شما باشند. کد برداشت به همان شماره فرستاده می‌شود.</p>
        <BankIdentityFields value={identity} onChange={setIdentity} />
        <MoneyActionButton type="submit" disabled={action.pending || query.isFetching || !validBankIdentity(identity)}>احراز مالکیت و ثبت درخواست</MoneyActionButton>
      </form>
    </details>}
    {!query.isError && request && !request.releasedAtUtc && !request.confirmedAtUtc && <form className="grid gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (!code) return;
      save(() => customerMoney.confirmWithdrawal(credit.id, code));
    }}>
      <MoneyActionButton disabled={action.pending || query.isFetching} onClick={() => void action.run(async () => {
        await customerMoney.sendCode(credit.id);
        setSent(true);
      })}>{sent ? "ارسال دوباره کد برداشت" : "ارسال کد برداشت"}</MoneyActionButton>
      {sent && <p role="status">کد به شماره موبایل تأییدشدهٔ حساب ارسال شد.</p>}
      <label>کد پیامکی
        <input dir="ltr" inputMode="numeric" autoComplete="one-time-code" className={moneyInputClass}
          value={code} onChange={(event) => setCode(normalizePhoneInput(event.target.value, 10))} />
      </label>
      <MoneyActionButton type="submit" disabled={!code || action.pending || query.isFetching}>تأیید برداشت</MoneyActionButton>
    </form>}
    <MoneyError>{action.error}</MoneyError>
    {request || query.isError ? <button type="button" className="justify-self-start text-primary underline"
      disabled={action.pending || query.isFetching} onClick={() => void query.refetch()}>بررسی وضعیت برداشت</button> : null}
  </article>;
}

export default function RefundCredits() {
  const query = useInfiniteQuery({
    queryKey: ["refund-credits"],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => customerMoney.credits(pageParam),
    getNextPageParam: (page) => page.length === 100 ? page.at(-1)?.cursor : undefined,
  });
  const credits = query.data?.pages.flat() ?? [];

  return <section className="mx-safe-area grid gap-3 rounded-lg bg-surface-secondary p-3">
    <h2 className="text-sm font-bold">اعتبار استرداد صفا</h2>
    {query.isPending && <p className="text-sm">در حال دریافت اعتبارها…</p>}
    {query.isError && <><MoneyError>دریافت اعتبارهای استرداد ناموفق بود.</MoneyError>
      <MoneyActionButton onClick={() => void query.refetch()}>تلاش دوباره</MoneyActionButton></>}
    {query.isSuccess && credits.length === 0 && <p className="text-sm">اعتبار استردادی ثبت نشده است.</p>}
    {credits.map((credit) => <Credit key={credit.id} credit={credit} />)}
    {query.hasNextPage && <MoneyActionButton disabled={query.isFetching} onClick={() => void query.fetchNextPage()}>نمایش اعتبارهای بیشتر</MoneyActionButton>}
  </section>;
}
