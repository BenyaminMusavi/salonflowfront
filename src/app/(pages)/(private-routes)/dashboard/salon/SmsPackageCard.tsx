"use client";

import { useEffect, useId, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_ADDRESS } from "@/services/common/apiAddress";
import { readMoney, writeMoney } from "@/services/domains/customer-money/customerMoney.service";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { MoneyActionButton } from "@/shared/components/composites/customer-money/MoneyControls";
import { APP_LOCALE } from "@/shared/utils/locale";
import { formatToman } from "@/shared/utils/salonDisplay";
import { SALON_TIME_ZONE } from "@/shared/utils/salonTime";
import { DashboardCard, DashboardSelect } from "../_components";

const api = API_ADDRESS.SMS_PACKAGES;

type Purchase = { status: string; paid: boolean; parts: number };
type SmsCreditSummary = {
  availableParts: number;
  heldParts: number;
  monthStartUtc: string;
  monthlySends: number;
  monthlyParts: number;
  monthlyValue: number;
  packageParts: number;
  packagePrice: number;
  hasSkippedMessages: boolean;
};

const countFormat = new Intl.NumberFormat(APP_LOCALE);
const monthFormat = new Intl.DateTimeFormat(APP_LOCALE, {
  month: "long",
  year: "numeric",
  timeZone: SALON_TIME_ZONE,
});

function UsageMetric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-foreground-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">
        <bdi>{value}</bdi>{unit && <span className="ms-1 text-xs font-normal text-foreground-muted">{unit}</span>}
      </dd>
    </div>
  );
}

export default function SmsPackageCard({ salonId }: { salonId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [purchaseId, setPurchaseId] = useState("");
  const [monthsAgo, setMonthsAgo] = useState(0);
  const queryClient = useQueryClient();
  const periodId = useId();
  const summaryQuery = useQuery({
    queryKey: ["sms-credit-summary", salonId, monthsAgo],
    queryFn: () => readMoney<SmsCreditSummary>(api.SUMMARY(monthsAgo)),
    placeholderData: keepPreviousData,
  });
  const summary = summaryQuery.data;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("smsPurchase");
    if (id && params.get("salon") === salonId) {
      setPurchaseId(id);
    }
  }, [salonId]);

  // Returning from the gateway (browser Back / bfcache) must unlock «خرید بسته پیامک».
  useEffect(() => {
    const unlock = () => setBusy(false);
    window.addEventListener("pageshow", unlock);
    return () => window.removeEventListener("pageshow", unlock);
  }, []);

  useEffect(() => {
    if (!purchaseId) return;
    let active = true;
    setMessage("در حال بررسی پرداخت…");
    void readMoney<Purchase>(api.PAYMENT_STATUS(purchaseId))
      .then((purchase) => {
        if (!active) return;
        if (purchase.paid) {
          setMessage("پرداخت تأیید شد. " + countFormat.format(purchase.parts) + " بخش پیامک خریداری شد.");
          void queryClient.invalidateQueries({ queryKey: ["sms-credit-summary", salonId] });
        } else if (["pending", "unknown", "needs_review"].includes(purchase.status)) {
          setMessage("نتیجه پرداخت در حال بررسی است. کمی بعد صفحه را تازه کنید.");
        } else {
          setMessage("پرداخت تکمیل نشد.");
        }
      })
      .catch(() => {
        if (active) setMessage("بررسی پرداخت ممکن نشد. صفحه را تازه کنید.");
      });
    return () => { active = false; };
  }, [purchaseId, queryClient, salonId]);

  async function pay() {
    setBusy(true);
    setMessage("");
    try {
      const session = await writeMoney<{ redirectUrl: string }>("post", api.START_PAYMENT);
      const destination = session?.redirectUrl && new URL(session.redirectUrl);
      if (!destination || destination.origin !== "https://gateway.zibal.ir") {
        throw new Error("Invalid payment destination");
      }
      window.location.assign(destination.href);
    } catch (error) {
      setMessage(getApiErrorMessage(error, "اتصال به درگاه پرداخت ممکن نشد. دوباره تلاش کنید.", { audience: "owner" }));
      setBusy(false);
    }
  }

  return (
    <DashboardCard role="region" aria-label="اعتبار پیامک" className="space-y-4 text-sm">
      <div className="space-y-1">
        <span className="text-foreground-muted">موجودی قابل‌مصرف</span>
        <p className="text-lg font-bold tabular-nums">
          <bdi>{summary ? countFormat.format(summary.availableParts) : "—"}</bdi>
          <span className="ms-1 text-sm font-normal text-foreground-muted">بخش</span>
        </p>
        {!!summary?.heldParts && (
          <p className="text-xs text-foreground-muted">
            <bdi>{countFormat.format(summary.heldParts)}</bdi> بخش برای ارسال‌های در حال بررسی رزرو شده است.
          </p>
        )}
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={periodId} className="font-semibold">مصرف ماهانه</label>
          <DashboardSelect
            id={periodId}
            className="w-auto"
            value={monthsAgo}
            onChange={(event) => setMonthsAgo(Number(event.target.value))}
          >
            <option value={0}>این ماه</option>
            <option value={1}>ماه قبل</option>
          </DashboardSelect>
        </div>
        {summaryQuery.isError ? (
          <button type="button" className="text-primary" onClick={() => void summaryQuery.refetch()}>
            دریافت اطلاعات ناموفق بود. تلاش دوباره
          </button>
        ) : summary && !summaryQuery.isPlaceholderData ? (
          <>
            <p className="text-xs text-foreground-muted">{monthFormat.format(new Date(summary.monthStartUtc))}</p>
            <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-surface-secondary p-3 sm:grid-cols-3">
              <UsageMetric label="تعداد ارسال" value={countFormat.format(summary.monthlySends)} />
              <UsageMetric label="بخش مصرف‌شده" value={countFormat.format(summary.monthlyParts)} />
              <UsageMetric label="ارزش مصرف" value={formatToman(summary.monthlyValue)} unit="تومان" />
            </dl>
          </>
        ) : (
          <p role="status" className="text-foreground-muted">در حال دریافت مصرف پیامک…</p>
        )}
      </div>

      {summary && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="space-y-1">
            <p>بسته <bdi>{countFormat.format(summary.packageParts)}</bdi> بخش</p>
            <p className="text-xs text-foreground-muted"><bdi>{formatToman(summary.packagePrice)}</bdi> تومان</p>
          </div>
          <MoneyActionButton disabled={busy} onClick={() => void pay()}>
            {busy ? "در حال اتصال به درگاه…" : "خرید بسته پیامک"}
          </MoneyActionButton>
        </div>
      )}
      {summary?.hasSkippedMessages && (
        <p>در 7 روز گذشته، بعضی پیامک‌ها به دلیل کمبود اعتبار ارسال نشدند.</p>
      )}
      {message && <p role="status">{message}</p>}
    </DashboardCard>
  );
}
