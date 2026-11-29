"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { API_ADDRESS } from "@/services/common/apiAddress";
import { readMoney, writeMoney, type Withdrawal } from "@/services/domains/customer-money/customerMoney.service";
import { useMoneyAction } from "@/services/domains/customer-money/useMoneyAction";
import { MoneyActionButton, MoneyError, moneyInputClass, rialLabel, RialMoneyInput } from "@/shared/components/composites/customer-money/MoneyControls";
import { withdrawalLabel } from "@/shared/components/composites/customer-money/RefundCredits";
import { formatSalonDayTime } from "@/shared/utils/salonTime";
import { normalizePhoneInput } from "@/shared/utils/phoneInput";
import SettlementOperations from "./SettlementOperations";

const api = API_ADDRESS.CUSTOMER_MONEY;
const card = "grid gap-3 rounded-xl border border-border bg-surface p-4 text-sm";

interface Dispute {
  id: string;
  appointmentId: string;
  openedAtUtc: string;
  upheld: boolean | null;
  refundPaymentId: string | null;
  proposedRefundAmountRial: number | null;
}
interface RefundPayment { id: string; heldAmountRial: number }

function DisputeRow({ row, refresh }: { row: Dispute; refresh: () => Promise<unknown> }) {
  const action = useMoneyAction("owner");
  const [reason, setReason] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [amountRial, setAmountRial] = useState<number | null>(null);
  const paymentsPath = api.ADMIN_DISPUTE(row.id, "refund-payments");
  const payments = useQuery({
    queryKey: [paymentsPath],
    queryFn: () => readMoney<RefundPayment[]>(paymentsPath),
    enabled: row.upheld === true,
  });
  const payment = payments.data?.find((item) => item.id === paymentId);
  const submit = (method: "post" | "put", operation: "review" | "refund-proposal" | "refund-approval", data: unknown, confirmation: string) => {
    if (!window.confirm(confirmation)) return;
    void action.run(async () => {
      try {
        await writeMoney(method, api.ADMIN_DISPUTE(row.id, operation), data);
        setAmountRial(null);
        setPaymentId("");
      } finally {
        await refresh();
      }
    });
  };

  return <article className={card}>
    <p>نوبت <bdi>{row.appointmentId}</bdi></p>
    <p>ثبت اعتراض {formatSalonDayTime(row.openedAtUtc)}</p>
    {row.upheld === null && <>
      <label>دلیل تصمیم<textarea maxLength={1000} className={moneyInputClass} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        {[true, false].map((upheld) => <MoneyActionButton key={String(upheld)} disabled={action.pending || !reason.trim()}
          onClick={() => submit("put", "review", { upheld, reason: reason.trim() }, upheld ? "اعتراض پذیرفته شود؟" : "اعتراض رد شود؟")}>
          {upheld ? "پذیرش اعتراض" : "رد اعتراض"}
        </MoneyActionButton>)}
      </div>
    </>}
    {row.upheld === true && <>
      <p>اعتراض پذیرفته شده است.</p>
      {payments.isPending && <p>در حال دریافت پرداخت‌های قابل استرداد…</p>}
      {payments.isError && <><MoneyError>دریافت پرداخت‌های قابل استرداد ناموفق بود.</MoneyError>
        <MoneyActionButton onClick={() => void payments.refetch()}>تلاش دوباره</MoneyActionButton></>}
      {payments.isSuccess && payments.data.length === 0 && <p>پرداخت قابل استردادی یافت نشد.</p>}
      {payments.isSuccess && payments.data.length > 0 && <>
        <label>پرداخت
          <select className={moneyInputClass} value={paymentId} onChange={(event) => setPaymentId(event.target.value)}>
            <option value="">انتخاب پرداخت</option>
            {payments.data.map((item) => <option key={item.id} value={item.id}>{item.id} · {rialLabel(item.heldAmountRial)} قابل استرداد</option>)}
          </select>
        </label>
        <RialMoneyInput label="مبلغ پیشنهادی استرداد" value={amountRial} onChange={setAmountRial} />
        <MoneyActionButton disabled={action.pending || payments.isFetching || !payment || amountRial == null || !Number.isSafeInteger(amountRial) || amountRial <= 0 || amountRial > payment.heldAmountRial}
          onClick={() => submit("put", "refund-proposal", { paymentId, amountRial }, "پیشنهاد استرداد ثبت شود؟")}>ثبت پیشنهاد استرداد</MoneyActionButton>
      </>}
      {row.refundPaymentId && row.proposedRefundAmountRial != null && <>
        <p>پیشنهاد ثبت‌شده {rialLabel(row.proposedRefundAmountRial)} برای پرداخت <bdi>{row.refundPaymentId}</bdi></p>
        <MoneyActionButton disabled={action.pending} onClick={() => submit("post", "refund-approval", {
          paymentId: row.refundPaymentId, amountRial: row.proposedRefundAmountRial,
        }, `استرداد ${rialLabel(row.proposedRefundAmountRial!)} تأیید شود؟`)}>تأیید مبلغ پیشنهادی استرداد</MoneyActionButton>
      </>}
    </>}
    <MoneyError>{action.error}</MoneyError>
  </article>;
}

function Disputes() {
  const query = useQuery({ queryKey: [api.ADMIN_DISPUTES], queryFn: () => readMoney<Dispute[]>(api.ADMIN_DISPUTES) });
  return <>
    <QueryState loading={query.isPending} failed={query.isError} empty={query.data?.length === 0} refresh={() => void query.refetch()} />
    {!query.isError && query.data?.map((row) => <DisputeRow key={row.id} row={row} refresh={query.refetch} />)}
  </>;
}

function WithdrawalRow({ row, refresh }: { row: Withdrawal; refresh: () => Promise<unknown> }) {
  const action = useMoneyAction("owner");
  return <article className={card}>
    <p>{rialLabel(row.amountRial)} · پایان شبا <bdi>{row.ibanLastFour}</bdi></p>
    <p><bdi>{row.id}</bdi></p>
    <p>{withdrawalLabel(row)}</p>
    {row.confirmedAtUtc && <p>تأیید مشتری {formatSalonDayTime(row.confirmedAtUtc)}</p>}
    {!row.releasedAtUtc && row.confirmedAtUtc && <MoneyActionButton disabled={action.pending} onClick={() => {
      if (row.bankState == null && !window.confirm("درخواست انتقال وجه به بانک ارسال شود؟")) return;
      void action.run(async () => {
        try { await writeMoney("post", api.ADMIN_WITHDRAWAL_PROCESS(row.id)); }
        finally { await refresh(); }
      });
    }}>{row.bankState == null ? "ارسال درخواست انتقال بانکی" : "استعلام بانک"}</MoneyActionButton>}
    <MoneyError>{action.error}</MoneyError>
  </article>;
}

function QueryState({ loading, failed, empty, refresh }: { loading: boolean; failed: boolean; empty: boolean; refresh: () => void }) {
  return <>
    {loading && <p>در حال دریافت…</p>}
    {failed && <MoneyError>دریافت اطلاعات ناموفق بود.</MoneyError>}
    {!failed && empty && <p>موردی یافت نشد.</p>}
    <MoneyActionButton className="justify-self-start" disabled={loading} onClick={refresh}>به‌روزرسانی</MoneyActionButton>
  </>;
}

function Withdrawals() {
  const [after, setAfter] = useState(0);
  const query = useQuery({ queryKey: [api.ADMIN_WITHDRAWALS, after], queryFn: () => readMoney<Withdrawal[]>(api.ADMIN_WITHDRAWALS, after) });
  const rows = query.data ?? [];
  return <>
    <QueryState loading={query.isPending} failed={query.isError} empty={query.data?.length === 0} refresh={() => void query.refetch()} />
    {!query.isError && rows.map((row) => <WithdrawalRow key={row.id} row={row} refresh={query.refetch} />)}
    <Pagination after={after} next={rows.length === 100 ? rows.at(-1)?.cursor : undefined} setAfter={setAfter} />
  </>;
}

function Pagination({ after, next, setAfter }: { after: number; next?: number | null; setAfter: (value: number) => void }) {
  return <div className="flex gap-2">
    {after > 0 && <MoneyActionButton onClick={() => setAfter(0)}>صفحه اول</MoneyActionButton>}
    {!!next && <MoneyActionButton onClick={() => setAfter(next)}>صفحه بعد</MoneyActionButton>}
  </div>;
}

interface OperationRow {
  id?: string;
  attemptId?: string;
  paymentId?: string;
  appointmentId?: string | null;
  platformInvoiceId?: string | null;
  provider?: string;
  amountRial?: number;
  status?: number;
  createdAtUtc?: string;
  completedAtUtc?: string | null;
  lastVerifiedAtUtc?: string | null;
  lastAttemptAtUtc?: string | null;
  submissionStartedAtUtc?: string | null;
}

function VerifyDigipay({ row, refresh }: { row: OperationRow; refresh: () => Promise<unknown> }) {
  const [trackingCode, setTrackingCode] = useState("");
  const [purchaseType, setPurchaseType] = useState("");
  const action = useMoneyAction("owner");
  const [checked, setChecked] = useState(false);
  return <form className="grid gap-2" onSubmit={(event) => {
    event.preventDefault();
    void action.run(async () => {
      setChecked(false);
      try {
        await writeMoney("post", api.ADMIN_DIGIPAY_VERIFY, {
          attemptId: row.id, trackingCode: trackingCode.trim(), amountRial: row.amountRial, purchaseType: Number(purchaseType),
        });
        setChecked(true);
      } finally { await refresh(); }
    });
  }}>
    <label>کد پیگیری در گزارش دیجی‌پی<input dir="ltr" className={moneyInputClass} value={trackingCode} onChange={(event) => setTrackingCode(event.target.value)} /></label>
    <label>کد نوع خرید در همان گزارش<input dir="ltr" inputMode="numeric" className={moneyInputClass} value={purchaseType}
      onChange={(event) => setPurchaseType(normalizePhoneInput(event.target.value, 9))} /></label>
    <MoneyActionButton type="submit" disabled={action.pending || !trackingCode.trim() || !purchaseType || !row.amountRial}>استعلام پرداخت از دیجی‌پی</MoneyActionButton>
    {checked && <p role="status">استعلام انجام شد. وضعیت را در صف پیگیری بررسی کنید.</p>}
    <MoneyError>{action.error}</MoneyError>
  </form>;
}

const queues = { attempts: "پرداخت‌های نیازمند پیگیری", refunds: "استردادها", "digipay-deliveries": "اعلام انجام خدمت به دیجی‌پی" } as const;
type Queue = keyof typeof queues;

function OperationsQueue({ queue }: { queue: Queue }) {
  const [after, setAfter] = useState(0);
  const path = api.ADMIN_OPERATIONS(queue);
  const query = useQuery({
    queryKey: [path, after],
    queryFn: () => readMoney<{ items: OperationRow[]; nextCursor: number | null }>(path, after),
  });
  return <>
    <QueryState loading={query.isPending} failed={query.isError} empty={query.data?.items.length === 0} refresh={() => void query.refetch()} />
    {!query.isError && query.data?.items.map((row) => <article key={row.id ?? row.attemptId} className={card}>
      <p>شناسه <bdi>{row.id ?? row.attemptId}</bdi></p>
      {row.appointmentId && <p>نوبت <bdi>{row.appointmentId}</bdi></p>}
      {row.platformInvoiceId && <p>صورت‌حساب <bdi>{row.platformInvoiceId}</bdi></p>}
      {row.paymentId && <p>پرداخت <bdi>{row.paymentId}</bdi></p>}
      <p>{row.provider === "digipay" || queue === "digipay-deliveries" ? "دیجی‌پی" : row.provider === "zibal" ? "زیبال" : "درگاه"}{row.amountRial != null && ` · ${rialLabel(row.amountRial)}`}</p>
      <p>{queue === "refunds" ? ({ 1: "در حال پیگیری", 5: "ناموفق و نیازمند پیگیری" }[row.status as 1 | 5] ?? "نامشخص")
        : queue === "attempts" ? ({ 5: "منقضی شده", 6: "نتیجه نامشخص", 7: "نیازمند بررسی" }[row.status as 5 | 6 | 7] ?? "نامشخص")
        : "در انتظار تأیید دریافت اعلام خدمت"}</p>
      {row.createdAtUtc && <p>ثبت‌شده {formatSalonDayTime(row.createdAtUtc)}</p>}
      {row.lastVerifiedAtUtc && <p>آخرین استعلام {formatSalonDayTime(row.lastVerifiedAtUtc)}</p>}
      {row.submissionStartedAtUtc && <p>شروع ارسال استرداد {formatSalonDayTime(row.submissionStartedAtUtc)}</p>}
      {row.completedAtUtc && <p>پایان خدمت {formatSalonDayTime(row.completedAtUtc)}</p>}
      {row.lastAttemptAtUtc && <p>آخرین تلاش {formatSalonDayTime(row.lastAttemptAtUtc)}</p>}
      {queue === "attempts" && row.provider === "digipay" && <VerifyDigipay row={row} refresh={query.refetch} />}
    </article>)}
    <Pagination after={after} next={query.data?.nextCursor} setAfter={setAfter} />
  </>;
}

const sections = { disputes: "اعتراض‌ها", ...queues, withdrawals: "برداشت‌ها", settlement: "تسویهٔ سالن" };
type Section = keyof typeof sections;

export default function CustomerMoneyAdmin() {
  const [section, setSection] = useState<Section>("disputes");
  return <div className="grid gap-4 text-foreground">
    <h1 className="text-xl font-bold">عملیات مالی مشتریان</h1>
    <nav aria-label="بخش‌های عملیات مالی" className="flex flex-wrap gap-2">
      {(Object.keys(sections) as Section[]).map((item) => <button type="button" key={item} aria-pressed={item === section}
        className={`rounded-lg border border-border px-3 py-2 text-sm ${item === section ? "bg-surface-brand text-content-brand" : "bg-surface"}`}
        onClick={() => setSection(item)}>{sections[item]}</button>)}
    </nav>
    {section === "disputes" ? <Disputes /> : section === "withdrawals" ? <Withdrawals /> :
      section === "settlement" ? <SettlementOperations /> : <OperationsQueue key={section} queue={section} />}
  </div>;
}
