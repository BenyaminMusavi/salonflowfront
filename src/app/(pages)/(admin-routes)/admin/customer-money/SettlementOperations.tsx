"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { API_ADDRESS } from "@/services/common/apiAddress";
import { readMoney, writeMoney } from "@/services/domains/customer-money/customerMoney.service";
import { useMoneyAction } from "@/services/domains/customer-money/useMoneyAction";
import { MoneyActionButton, MoneyError, moneyInputClass, rialLabel, RialMoneyInput } from "@/shared/components/composites/customer-money/MoneyControls";
import { DateField } from "@/shared/components/composites/date-picker/DateField";
import { addDaysYmd, formatSalonDayTime, salonWallClockToUtcIso } from "@/shared/utils/salonTime";

const api = API_ADDRESS.CUSTOMER_MONEY;
const card = "grid gap-3 rounded-xl border border-border bg-surface p-4 text-sm";
const guid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Readiness = {
  status: string;
  receivedAt: string | null;
  settlementDate: string | null;
  disputeDeadline: string;
  grossAmountRial: number;
  receivedNetAmountRial: number | null;
  gatewayFeeRial: number | null;
  processedRefundAmountRial: number;
  platformCommissionRial: number | null;
  salonShareRial: number | null;
  returnedGatewayFeeRial: number | null;
};
type Statement = {
  id: string;
  closedAtUtc: string;
  cutoffUtc: string;
  totalRial: number;
  paidAtUtc: string | null;
  payoutAmountRial: number | null;
  payoutBankReference: string | null;
  revisedAtUtc: string | null;
  lines: { paymentId: string; grossAmountRial: number; gatewayFeeRial: number; refundedAmountRial: number; salonShareRial: number }[];
};
type ReviewLine = { paymentId: string; status: string; paidShareRial: number; currentShareRial: number | null; adjustmentRial: number | null };

const statuses: Record<string, string> = {
  awaiting_receipt: "در انتظار ثبت وصول وجه",
  dispute_open: "پرونده اعتراض باز است",
  dispute_refund_unresolved: "استرداد اعتراض تعیین تکلیف نشده است",
  refund_pending: "استرداد در جریان است",
  refunded: "مبلغ مسترد شده است",
  fee_unreconciled: "کارمزد نیاز به تطبیق دارد",
  no_amount_due: "مبلغ قابل تسویه وجود ندارد",
  negative_balance: "مانده منفی است",
  service_unconfirmed: "پایان خدمت تأیید نشده است",
  eligible: "آماده تسویه",
  scheduled: "زمان‌بندی شده",
};

function RefLookup({ label, button, onSelect, disabled = false }: { label: string; button: string; onSelect: (id: string) => void; disabled?: boolean }) {
  const [value, setValue] = useState("");
  return <form className="grid gap-2" onSubmit={(event) => {
    event.preventDefault();
    if (guid.test(value.trim())) onSelect(value.trim());
  }}>
    <label>{label}<input dir="ltr" className={moneyInputClass} value={value} onChange={(event) => setValue(event.target.value)} /></label>
    <MoneyActionButton className="justify-self-start" type="submit" disabled={disabled || !guid.test(value.trim())}>{button}</MoneyActionButton>
  </form>;
}

function Value({ label, amount }: { label: string; amount: number | null }) {
  return amount == null ? null : <p>{label} · {rialLabel(amount)}</p>;
}

function DateTimeFields({ day, time, setDay, setTime }: { day: string; time: string; setDay: (value: string) => void; setTime: (value: string) => void }) {
  return <>
    <DateField label="تاریخ بانکی به وقت تهران" value={day} onChange={setDay} />
    <label>ساعت بانکی به وقت تهران<input type="time" step={1} dir="ltr" className={moneyInputClass} value={time} onChange={(event) => setTime(event.target.value)} /></label>
  </>;
}

function ReceiptForm({ id, feeReturn, refresh }: { id: string; feeReturn?: boolean; refresh: () => Promise<unknown> }) {
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [fee, setFee] = useState<number | null>(null);
  const [deducted, setDeducted] = useState<number | null>(null);
  const action = useMoneyAction("owner");
  const [saved, setSaved] = useState(false);
  const label = feeReturn ? "ثبت وصول کارمزد برگشتی" : "ثبت وصول وجه";
  const valid = [amount, fee ?? 0, deducted ?? 0].every((value) => value != null && value >= 0 && Number.isSafeInteger(value))
    && (feeReturn ? (amount ?? 0) > 0 : fee != null);
  return <details>
    <summary className="cursor-pointer text-primary">{label}</summary>
    <form className="mt-3 grid gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (!valid || !day || !time || !reference.trim() || !window.confirm(`${label} تأیید شود؟`)) return;
      void action.run(async () => {
        const receivedAt = salonWallClockToUtcIso(day, time);
        setSaved(false);
        try {
          await writeMoney("put", api.ADMIN_SETTLEMENT_PAYMENT(id, feeReturn ? "fee-return" : "receipt"), {
            bankReference: reference.trim(), receivedAt,
            ...(feeReturn ? { amountRial: amount } : {
              netAmountRial: amount, gatewayFeeRial: fee, refundsDeductedRial: deducted ?? 0,
            }),
          });
          setSaved(true);
        } finally { await refresh(); }
      });
    }}>
      <RialMoneyInput label={feeReturn ? "مبلغ کارمزد برگشتی" : "مبلغ خالص واریزی"} value={amount} onChange={setAmount} />
      {!feeReturn && <>
        <RialMoneyInput label="کارمزد درگاه" value={fee} onChange={setFee} />
        <RialMoneyInput label="استرداد کسرشده از واریز" value={deducted} onChange={setDeducted} />
      </>}
      <label>مرجع بانکی<input dir="ltr" className={moneyInputClass} value={reference} onChange={(event) => setReference(event.target.value)} /></label>
      <DateTimeFields day={day} time={time} setDay={setDay} setTime={setTime} />
      <MoneyActionButton type="submit" disabled={action.pending || saved || !valid || !day || !time || !reference.trim()}>{label}</MoneyActionButton>
      {saved && <p role="status">اطلاعات وصول ثبت شد.</p>}
      <MoneyError>{action.error}</MoneyError>
    </form>
  </details>;
}

function ZibalCandidates({ id }: { id: string }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [range, setRange] = useState<{ from: string; to: string }>();
  const path = api.ADMIN_SETTLEMENT_PAYMENT(id, "zibal-candidates");
  const query = useQuery({
    queryKey: [path, range],
    enabled: !!range,
    queryFn: () => {
      const params = new URLSearchParams(range);
      return readMoney<{ reference: string; batchAmountRial: number; transactionAmountRial: number | null; bankCreditMatched: boolean }[]>(
        `${path}?${params}`,
      );
    },
  });
  return <details>
    <summary className="cursor-pointer text-primary">جستجوی واریزهای زیبال</summary>
    <form className="mt-3 grid gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (!from || !to || from > to) return;
      const next = { from: salonWallClockToUtcIso(from, "00:00"), to: salonWallClockToUtcIso(addDaysYmd(to, 1), "00:00") };
      if (next.from === range?.from && next.to === range.to) void query.refetch();
      else setRange(next);
    }}>
      <DateField label="از تاریخ" value={from} onChange={setFrom} max={to || undefined} />
      <DateField label="تا تاریخ" value={to} onChange={setTo} min={from || undefined} />
      <MoneyActionButton type="submit" disabled={!from || !to || from > to || query.isFetching}>استعلام واریزهای زیبال</MoneyActionButton>
    </form>
    {query.isFetching && <p>در حال استعلام…</p>}
    {query.isError && <MoneyError>استعلام فهرست واریزهای زیبال ناموفق بود.</MoneyError>}
    {query.isSuccess && query.data.length === 0 && <p>واریزی در این بازه یافت نشد.</p>}
    {query.isSuccess && query.data.map((item) => <div className="mt-2 rounded-lg border border-border p-2" key={item.reference}>
      <p>مرجع <bdi>{item.reference}</bdi></p>
      <Value label="مبلغ دسته" amount={item.batchAmountRial} />
      <Value label="مبلغ تراکنش" amount={item.transactionAmountRial} />
      <p>{item.bankCreditMatched ? "واریز بانکی تطبیق دارد" : "واریز بانکی هنوز تطبیق ندارد"}</p>
    </div>)}
  </details>;
}

function PaymentSettlement({ id }: { id: string }) {
  const path = api.ADMIN_SETTLEMENT_PAYMENT(id);
  const query = useQuery({ queryKey: [path], queryFn: () => readMoney<Readiness>(path) });
  const row = query.data;
  return <div className={card}>
    <p>پرداخت <bdi>{id}</bdi></p>
    <MoneyActionButton className="justify-self-start" disabled={query.isFetching} onClick={() => void query.refetch()}>به‌روزرسانی وضعیت</MoneyActionButton>
    {query.isPending && <p>در حال دریافت وضعیت تسویه…</p>}
    {query.isError && <MoneyError>دریافت وضعیت تسویه ناموفق بود.</MoneyError>}
    {query.isSuccess && row && <>
      <p className="font-bold">{statuses[row.status] ?? "وضعیت تسویه نامشخص است"}</p>
      {row.receivedAt && <p>وصول واقعی وجه {formatSalonDayTime(row.receivedAt)}</p>}
      {row.disputeDeadline && <p>پایان مهلت اعتراض {formatSalonDayTime(row.disputeDeadline)}</p>}
      {row.settlementDate && <p>تاریخ تسویه {formatSalonDayTime(row.settlementDate)}</p>}
      <Value label="مبلغ ناخالص" amount={row.grossAmountRial} />
      <Value label="وصول خالص" amount={row.receivedNetAmountRial} />
      <Value label="کارمزد درگاه" amount={row.gatewayFeeRial} />
      <Value label="کارمزد برگشتی" amount={row.returnedGatewayFeeRial} />
      <Value label="استرداد انجام‌شده" amount={row.processedRefundAmountRial} />
      <Value label="سهم صفا" amount={row.platformCommissionRial} />
      <Value label="سهم سالن" amount={row.salonShareRial} />
      <ZibalCandidates id={id} />
      {(!row.receivedAt || row.gatewayFeeRial == null) && <ReceiptForm id={id} refresh={query.refetch} />}
      {row.receivedAt && row.gatewayFeeRial != null && row.gatewayFeeRial > 0 && !row.returnedGatewayFeeRial &&
        <ReceiptForm id={id} refresh={query.refetch} feeReturn />}
    </>}
  </div>;
}

function StatementActions({ row, refresh, refreshReview }: { row: Statement; refresh: () => Promise<unknown>; refreshReview: () => Promise<unknown> }) {
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [reference, setReference] = useState("");
  const [iban, setIban] = useState("");
  const [reason, setReason] = useState("");
  const action = useMoneyAction("owner");
  const canPay = Number.isSafeInteger(row.totalRial) && row.totalRial > 0 && day && time && reference.trim() && /^IR\d{24}$/i.test(iban.trim());

  return <>
    {!row.paidAtUtc && <>
      <details>
        <summary className="cursor-pointer text-primary">ثبت پرداخت بانکی صورت‌حساب</summary>
        <form className="mt-3 grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (!canPay || !window.confirm(`پرداخت بانکی ${rialLabel(row.totalRial)} ثبت شود؟`)) return;
          void action.run(async () => {
            try {
              await writeMoney("put", api.ADMIN_SETTLEMENT_STATEMENT(row.id, "payout"), {
                amountRial: row.totalRial, bankReference: reference.trim(), destinationIban: iban.trim().toUpperCase(),
                paidAt: salonWallClockToUtcIso(day, time),
              });
            } finally { await refresh(); await refreshReview(); }
          });
        }}>
          <label>مرجع بانکی<input dir="ltr" className={moneyInputClass} value={reference} onChange={(event) => setReference(event.target.value)} /></label>
          <label>شبای مقصد تأییدشدهٔ سالن<input dir="ltr" className={moneyInputClass} value={iban} onChange={(event) => setIban(event.target.value)} /></label>
          <DateTimeFields day={day} time={time} setDay={setDay} setTime={setTime} />
          <MoneyActionButton type="submit" disabled={action.pending || !canPay}>ثبت پرداخت بانکی انجام‌شده</MoneyActionButton>
        </form>
      </details>
      <details>
        <summary className="cursor-pointer text-primary">بازنگری صورت‌حساب</summary>
        <label>دلیل بازنگری<textarea maxLength={500} className={moneyInputClass} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        <MoneyActionButton disabled={action.pending || !reason.trim()} onClick={() => {
          if (!window.confirm("بازنگری صورت‌حساب ثبت شود؟")) return;
          void action.run(async () => {
            try { await writeMoney("post", api.ADMIN_SETTLEMENT_STATEMENT(row.id, "revision"), { reason: reason.trim() }); }
            finally { await refresh(); await refreshReview(); }
          });
        }}>ثبت بازنگری</MoneyActionButton>
      </details>
    </>}
    <MoneyError>{action.error}</MoneyError>
  </>;
}

function StatementDetails({ id, selectPayment }: { id: string; selectPayment: (id: string) => void }) {
  const path = api.ADMIN_SETTLEMENT_STATEMENT(id);
  const query = useQuery({ queryKey: [path], queryFn: () => readMoney<Statement>(path) });
  const reviewPath = api.ADMIN_SETTLEMENT_STATEMENT(id, "payout-review");
  const review = useQuery({ queryKey: [reviewPath], queryFn: () => readMoney<ReviewLine[]>(reviewPath), enabled: !!query.data?.paidAtUtc });
  const row = query.data;

  return <div className={card}>
    <p>صورت‌حساب <bdi>{id}</bdi></p>
    <MoneyActionButton className="justify-self-start" disabled={query.isFetching || review.isFetching} onClick={async () => {
      await query.refetch();
      if (row?.paidAtUtc) await review.refetch();
    }}>به‌روزرسانی صورت‌حساب</MoneyActionButton>
    {query.isPending && <p>در حال دریافت صورت‌حساب…</p>}
    {query.isError && <MoneyError>دریافت صورت‌حساب ناموفق بود.</MoneyError>}
    {query.isSuccess && row && <>
      <p>بسته‌شده {formatSalonDayTime(row.closedAtUtc)} · پایان دوره {formatSalonDayTime(row.cutoffUtc)}</p>
      <Value label="مجموع صورت‌حساب" amount={row.totalRial} />
      {row.revisedAtUtc && <p>بازنگری ثبت‌شده {formatSalonDayTime(row.revisedAtUtc)}</p>}
      {row.paidAtUtc && <p>پرداخت ثبت‌شده {formatSalonDayTime(row.paidAtUtc)} · <bdi>{row.payoutBankReference}</bdi></p>}
      <Value label="پرداخت ثبت‌شده" amount={row.payoutAmountRial} />
      {row.paidAtUtc && review.isPending && <p>در حال بررسی ردیف‌های تسویه…</p>}
      {row.paidAtUtc && review.isError && <MoneyError>دریافت بررسی ردیف‌های تسویه ناموفق بود.</MoneyError>}
      {row.lines.map((line) => {
        const current = review.data?.find((item) => item.paymentId === line.paymentId);
        return <div key={line.paymentId} className="grid gap-1 rounded-lg border border-border p-2">
          <button type="button" className="justify-self-start text-primary underline" onClick={() => selectPayment(line.paymentId)}>بررسی پرداخت <bdi>{line.paymentId}</bdi></button>
          <Value label="ناخالص" amount={line.grossAmountRial} />
          <Value label="کارمزد" amount={line.gatewayFeeRial} />
          <Value label="استرداد" amount={line.refundedAmountRial} />
          <Value label="سهم ثبت‌شده" amount={line.salonShareRial} />
          {current && <>
            <p>{statuses[current.status] ?? "وضعیت بررسی نامشخص است"}</p>
            <Value label="سهم فعلی" amount={current.currentShareRial} />
            <Value label="تعدیل" amount={current.adjustmentRial} />
          </>}
        </div>;
      })}
      <StatementActions row={row} refresh={query.refetch} refreshReview={async () => {
        if (row.paidAtUtc) await review.refetch();
      }} />
    </>}
  </div>;
}

export default function SettlementOperations() {
  const [payment, setPayment] = useState("");
  const [statement, setStatement] = useState("");
  const [empty, setEmpty] = useState(false);
  const action = useMoneyAction("owner");

  return <div className="grid gap-4">
    <section className={card}>
      <h2 className="font-bold">صورت‌حساب سالن</h2>
      <RefLookup label="شناسه سالن" button="بستن صورت‌حساب قابل تسویه" disabled={action.pending} onSelect={(salonId) => {
        if (!window.confirm("صورت‌حساب مبالغ قابل تسویهٔ این سالن بسته شود؟")) return;
        void action.run(async () => {
          setEmpty(false);
          const result = await writeMoney<Statement>("post", api.ADMIN_SETTLEMENT_CLOSE(salonId));
          if (result) setStatement(result.id);
          else {
            setStatement("");
            setEmpty(true);
          }
        });
      }} />
      <RefLookup label="شناسه صورت‌حساب" button="مشاهده صورت‌حساب" onSelect={setStatement} />
      {empty && <p>API صورت‌حساب قابل بستن برنگرداند.</p>}
      <MoneyError>{action.error}</MoneyError>
    </section>
    {statement && <StatementDetails key={statement} id={statement} selectPayment={setPayment} />}
    <section className={card}>
      <h2 className="font-bold">وضعیت تسویهٔ پرداخت</h2>
      <p>دورهٔ تسویهٔ زیبال شنبه‌هاست. دیجی‌پی زودتر از 24 ساعت پس از وصول واقعی وجه تسویه نمی‌شود. پایان خدمت و مهلت اعتراض و رفع پرونده‌های باز برای تسویه لازم‌اند.</p>
      <RefLookup label="شناسه پرداخت" button="مشاهده وضعیت تسویه" onSelect={setPayment} />
    </section>
    {payment && <PaymentSettlement key={payment} id={payment} />}
  </div>;
}
