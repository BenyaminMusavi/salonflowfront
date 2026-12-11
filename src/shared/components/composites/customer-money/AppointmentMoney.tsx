"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import Link from "next/link";
import { canStartDeposit, customerMoney } from "@/services/domains/customer-money/customerMoney.service";
import { useMoneyAction } from "@/services/domains/customer-money/useMoneyAction";
import { appointmentMoneyKey, type useDepositStatus } from "@/services/domains/customer-money/useDepositStatus";
import { RouteAddress } from "@/shared/data/routeAddress";
import { formatSalonDayTime } from "@/shared/utils/salonTime";
import { formatToman } from "@/shared/utils/salonDisplay";
import { MY_APPOINTMENT_DETAIL_QUERY_KEY } from "@/services/domains/appointments/hooks/useQueryMyAppointmentById";
import { MY_APPOINTMENTS_QUERY_KEY } from "@/services/domains/appointments/hooks/useQueryMyAppointments";
import { MoneyActionButton, MoneyError } from "./MoneyControls";

const paymentLabels: Record<string, string> = {
  pending: "پرداخت در جریان است.",
  unknown: "نتیجه پرداخت هنوز مشخص نیست.",
  needs_review: "پرداخت نیاز به بررسی دارد.",
  expired: "مهلت تلاش پرداخت پایان یافت.",
  failed: "پرداخت ناموفق بود.",
  cancelled: "پرداخت لغو شد.",
};

const disputeLabels: Record<string, string> = {
  under_review: "اعتراض در حال بررسی است.",
  rejected: "اعتراض پذیرفته نشد.",
  awaiting_refund_approval: "اعتراض پذیرفته شد و مبلغ استرداد در انتظار تأیید است.",
  refund_pending: "استرداد در حال پیگیری است.",
  refunded: "استرداد انجام شد.",
  refund_needs_review: "استرداد نیاز به بررسی دارد.",
};

export default function AppointmentMoney({ id, payment, showDispute = true }: {
  id: string;
  payment: ReturnType<typeof useDepositStatus>;
  showDispute?: boolean;
}) {
  const client = useQueryClient();
  const action = useMoneyAction();
  const [now, setNow] = useState(Date.now);
  const key = appointmentMoneyKey(id);
  const status = payment.data;
  const hold = status?.holdExpiresAt;
  const paid = status?.depositPaid === true;
  useEffect(() => {
    if (!paid) return;
    void client.invalidateQueries({ queryKey: [MY_APPOINTMENT_DETAIL_QUERY_KEY, id] });
    void client.invalidateQueries({ queryKey: [MY_APPOINTMENTS_QUERY_KEY] });
  }, [client, id, paid]);
  const policy = useQuery({ queryKey: [...key, "policy"], queryFn: () => customerMoney.policy(id), enabled: paid });
  const dispute = useQuery({ queryKey: [...key, "dispute"], queryFn: () => customerMoney.dispute(id), enabled: showDispute });
  const disputeStatus = dispute.data;
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const terms = policy.data;
  useEffect(() => {
    if (!hold && !terms) return;
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, [hold, terms]);
  const canDispute = paid && disputeStatus === null && !dispute.isError && !policy.isError && terms
    && now >= Date.parse(terms.opensAt) && now < Date.parse(terms.closesAt);
  if (payment.isPending) return <p role="status" className="text-sm text-foreground-muted">
    {payment.fetchStatus === "paused"
      ? "برای بررسی وضعیت پرداخت به اینترنت وصل شوید."
      : "در حال بررسی وضعیت پرداخت…"}
  </p>;
  if (!payment.isError && !dispute.isError && !hold && !paid && !disputeStatus && status?.status === "none") return null;

  return (
    <section className="grid gap-3 rounded-2xl bg-surface-secondary p-4 text-start text-sm">
      <h2 className="font-bold">پرداخت و استرداد بیعانه</h2>
      <MoneyError>{payment.isError ? "دریافت وضعیت پرداخت ناموفق بود." : ""}</MoneyError>
      {paid && <p>پرداخت بیعانه تأیید شد{status.amount > 0 ? ` · ${formatToman(status.amount)} تومان` : ""}.</p>}
      {status && !paid && status.status !== "none" &&
        <p>{paymentLabels[status.status] ?? "وضعیت پرداخت نامشخص است."}</p>}
      {hold && !paid && <p>{Date.parse(hold) > now
        ? "این نوبت در انتظار تأیید پرداخت بیعانه است."
        : "مهلت پرداخت پایان یافته است. وضعیت نهایی پرداخت را بررسی کنید."}</p>}
      {canStartDeposit(status, now) && (
        <MoneyActionButton disabled={action.pending} onClick={() => void action.run(() => customerMoney.redirectToDeposit(id))}>
          پرداخت بیعانه
        </MoneyActionButton>
      )}
      {terms && <p className="leading-7">{terms.terms.replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 1776))}</p>}
      {policy.isError && <MoneyError>دریافت شرایط پرداخت و اعتراض ناموفق بود.</MoneyError>}
      {showDispute && <>
        {paid && terms && <p>پایان مهلت اعتراض: {formatSalonDayTime(terms.closesAt)}</p>}
        {dispute.isError && <MoneyError>دریافت وضعیت اعتراض ناموفق بود.</MoneyError>}
        {canDispute && <MoneyActionButton disabled={action.pending || dispute.isFetching} onClick={() => void action.run(async () => {
          if (!window.confirm("اعتراض برای این نوبت ثبت شود؟")) return;
          try { await customerMoney.openDispute(id); } finally { await refresh(); }
        })}>ثبت اعتراض</MoneyActionButton>}
        {disputeStatus && <div className="grid gap-2">
          <p>{disputeLabels[disputeStatus.status] ?? "وضعیت اعتراض نامشخص است."}</p>
          {disputeStatus.refundTargetAt && <p>زمان هدف پیگیری: {formatSalonDayTime(disputeStatus.refundTargetAt)}</p>}
          {disputeStatus.refundReviewAt && <p>زمان بررسی مجدد: {formatSalonDayTime(disputeStatus.refundReviewAt)}</p>}
          {disputeStatus.status === "refunded" && <p>استرداد خرید دیجی‌پی از طریق دیجی‌پی قابل پیگیری است. برای پرداخت زیبال، <Link className="text-primary underline" href={RouteAddress.WALLET.BASE}>اعتبار استرداد را در کیف پول</Link> ببینید.</p>}
        </div>}
      </>}
      <MoneyError>{action.error}</MoneyError>
      <button type="button" className="justify-self-start text-primary underline" disabled={action.pending || payment.isFetching} onClick={() => void refresh()}>بررسی دوباره وضعیت</button>
    </section>
  );
}
