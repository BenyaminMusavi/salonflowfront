"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  CaretDownIcon,
  CaretUpIcon,
  CheckCircleIcon,
  CreditCardIcon,
  HandshakeIcon,
  PercentIcon,
  ReceiptIcon,
} from "@phosphor-icons/react";
import BackHeader from "@/shared/components/composites/layout/back-header/BackHeader";
import { useQuerySubscriptionPlans } from "@/services/domains/subscriptions/hooks/useQuerySubscriptionPlans";
import {
  useMutateCheckout,
  useMutatePreviewCheckout,
} from "@/services/domains/subscriptions/hooks/useMutateSubscriptions";
import {
  ICheckoutPreviewResult,
  ISubscriptionPlan,
} from "@/services/domains/subscriptions/types/subscriptions.type";
import { useQuerySubscriptionMe } from "@/services/domains/subscriptions/hooks/useQuerySubscriptionMe";
import { useSubscriptionEntitlement } from "@/services/domains/subscriptions/hooks/useSubscriptionEntitlement";
import {
  LAUNCH_FREE_LABEL,
  canPurchaseSubscription,
  effectivePlanPrice,
  formatRialAsToman,
  platformInvoiceStatusLabel,
} from "@/services/domains/subscriptions/utils/subscription-display";
import { formatPercent } from "@/shared/utils/percent";
import MySubscriptionCard from "./MySubscriptionCard";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useTokenStore } from "@/services/authentication-store/useTokenStore";
import { RouteAddress } from "@/shared/data/routeAddress";
import { cn } from "@/shared/utils/className";
import { getLoginHref } from "@/shared/utils/authRedirect";
import { useHydrated } from "@/shared/hooks/useHydrated";
import subscriptionsService from "@/services/domains/subscriptions/subscriptions.service";
import { PlatformInvoiceStatus } from "@/services/common/enums/domain-enums";

const FAQ_ITEMS: { question: string; answer: string }[] = [
  {
    question: "صفا دقیقاً چه کاری برای سالن من انجام می‌دهد؟",
    answer:
      "صفا نوبت‌دهی آنلاین، مدیریت مشتریان و کارکنان، و گزارش‌های مالی سالن شما را در یک اپلیکیشن جمع می‌کند؛ دیگر لازم نیست هر تماس تلفنی را خودتان جواب بدهید یا دفترچه‌ی نوبت را دستی نگه دارید.",
  },
  {
    question: "با خرید اشتراک، دقیقاً به چه امکاناتی دسترسی پیدا می‌کنم؟",
    answer:
      "پنل کامل مدیریت سالن برایتان فعال می‌شود: تقویم نوبت‌ها، مدیریت خدمات و قیمت‌ها، دسترسی کارکنان، گزارش مالی و تحلیل عملکرد سالن — همه از یک‌جا.",
  },
  {
    question: "تفاوت طرح‌های اشتراک در چیست؟",
    answer:
      "امکانات همه‌ی طرح‌ها کاملاً یکسان است؛ تنها تفاوت، مدت زمان اشتراک است — هرچه طرح طولانی‌تری انتخاب کنید، هزینه‌ی ماهانه‌ی شما کمتر می‌شود.",
  },
  {
    question: "اگر اشتراکم را لغو کنم چه می‌شود؟",
    answer:
      "همین صفحه می‌توانید اشتراک را لغو کنید. اشتراک تا پایان دوره‌ی پرداخت‌شده فعال می‌ماند و تمدید نمی‌شود؛ مبلغ پرداخت‌شده برگردانده نمی‌شود. اگر پشیمان شدید، «درخواست برگرداندن لغو» را بزنید تا تیم صفا بررسی کند.",
  },
  {
    question: "برای استفاده از صفا نیاز به دانش حسابداری یا فنی دارم؟",
    answer:
      "نه. صفا برای صاحبان سالن طراحی شده، نه حسابدارها — گزارش‌های مالی به زبان ساده نمایش داده می‌شوند و راه‌اندازی اولیه فقط چند دقیقه زمان می‌برد.",
  },
  {
    question: "بعد از پایان اشتراک، اطلاعات سالنم از بین می‌رود؟",
    answer:
      "خیر، نوبت‌ها، مشتریان و گزارش‌های ثبت‌شده‌ی شما ذخیره می‌مانند؛ فقط تا وقتی تمدید نکنید، دسترسی به پنل مدیریتی موقتاً غیرفعال می‌شود.",
  },
];

/** Every active plan the backend returns, in the admin-set sortOrder (then shortest first). */
function sortPlansForDisplay(plans: ISubscriptionPlan[]) {
  return [...plans].sort(
    (a, b) =>
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
      a.durationMonths - b.durationMonths ||
      a.price - b.price
  );
}

/** «20٪ تخفیف افتتاحیه — 10 روز باقی مانده»; the discounted price itself always comes from the server. */
function planDiscountLabel(plan: ISubscriptionPlan): string {
  const title = [
    plan.discountPercent != null ? `${formatPercent(plan.discountPercent)} تخفیف` : "تخفیف",
    plan.campaignName ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  const remaining =
    plan.discountRemainingDays != null ? ` — ${plan.discountRemainingDays} روز باقی مانده` : "";
  return title + remaining;
}

/** originalPrice → campaign / code / launch discounts → tax → finalPrice, all from the preview. */
function PriceBreakdown({ preview }: { preview: ICheckoutPreviewResult }) {
  const rows: { label: string; value: string; accent?: boolean }[] = [
    { label: "قیمت طرح", value: `${formatRialAsToman(preview.originalPrice)} تومان` },
  ];
  if ((preview.campaignDiscount ?? 0) > 0) {
    rows.push({
      label: preview.campaignName ? `تخفیف ${preview.campaignName}` : "تخفیف طرح",
      value: `−${formatRialAsToman(preview.campaignDiscount)} تومان`,
      accent: true,
    });
  }
  if ((preview.promoDiscount ?? 0) > 0) {
    rows.push({
      label: "تخفیف کد",
      value: `−${formatRialAsToman(preview.promoDiscount)} تومان`,
      accent: true,
    });
  }
  if ((preview.launchDiscount ?? 0) > 0) {
    rows.push({
      label: "تخفیف راه‌اندازی",
      value: `−${formatRialAsToman(preview.launchDiscount)} تومان`,
      accent: true,
    });
  }
  if (preview.taxAmount != null) {
    rows.push({
      label: `مالیات${preview.taxRatePercent != null ? ` (${formatPercent(preview.taxRatePercent)})` : ""}`,
      value: `${formatRialAsToman(preview.taxAmount)} تومان`,
    });
  }
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-surface-tertiary px-4 py-3 text-xs">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-3">
          <span className="text-foreground-muted">{row.label}</span>
          <span className={row.accent ? "font-semibold text-primary" : "text-foreground"}>
            {row.value}
          </span>
        </div>
      ))}
      {preview.finalPrice === 0 && (preview.launchDiscount ?? 0) > 0 ? (
        <p className="mt-1 text-center font-bold text-primary">{LAUNCH_FREE_LABEL}</p>
      ) : null}
    </div>
  );
}

export default function SubscriptionsView({ fromOnboarding = false, invoiceKey }: {
  fromOnboarding?: boolean;
  invoiceKey?: string;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const isLoggedIn = useTokenStore((s) => s.isLoggedIn);

  const { data: plansRes, isLoading: plansLoading, isError: plansError } =
    useQuerySubscriptionPlans();
  const { mutateAsync: checkout, isPending: checkoutPending } =
    useMutateCheckout();
  const { mutateAsync: previewCheckout, isPending: previewPending } =
    useMutatePreviewCheckout();

  const plans = plansRes?.data ?? [];
  const displayPlans = useMemo(() => sortPlansForDisplay(plans), [plans]);

  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [openingResult, openResult] = useTransition();
  const checkoutStarted = useRef(false);
  const purchaseHref = RouteAddress.SUBSCRIPTIONS.BASE + (fromOnboarding ? "?from=onboarding" : "");
  const invoiceHref = (id: string | number) =>
    `${purchaseHref}${fromOnboarding ? "&" : "?"}invoice=${encodeURIComponent(id)}`;
  const invoices = useQuery({
    queryKey: ["my-subscription-invoices"],
    queryFn: () => subscriptionsService.getMyInvoices(),
    enabled: hydrated && isLoggedIn,
    staleTime: 0,
  });
  const invoice = hydrated && isLoggedIn && invoiceKey !== undefined
    ? invoices.data?.data.find((item) => String(item.id) === invoiceKey || item.publicId?.toLowerCase() === invoiceKey)
    : undefined;
  const showingResult = invoiceKey !== undefined;
  const pendingInvoice = hydrated && isLoggedIn
    ? invoices.data?.data.find((item) => item.status === PlatformInvoiceStatus.Pending)
    : undefined;

  const { data: meRes } = useQuerySubscriptionMe();
  const subscription = meRes?.data ?? null;
  // Status 8 (waiting for salon approval) can't buy again.
  const purchaseBlocked =
    !!subscription && !canPurchaseSubscription(Number(subscription.status));
  const { ownedSalonCount } = useSubscriptionEntitlement();

  // The price breakdown for the selected plan (+ the code applied with "ثبت"), always from the
  // server. Plan or code changes re-run it; a code that fails falls back to the no-code preview.
  const [appliedCode, setAppliedCode] = useState("");
  const [preview, setPreview] = useState<{
    planId: number;
    code: string;
    result: ICheckoutPreviewResult;
  } | null>(null);
  const [promoError, setPromoError] = useState("");

  const selectedPlan =
    displayPlans.find((p) => p.id === selectedPlanId) ?? displayPlans[0] ?? null;
  const selectedPlanKey = selectedPlan?.id ?? null;

  useEffect(() => {
    if (!isLoggedIn || showingResult || selectedPlanKey == null) return;
    let stale = false;
    const failed = (message: string) => {
      if (appliedCode) {
        setPromoError(message);
        setAppliedCode("");
      } else {
        setPreview(null);
      }
    };
    previewCheckout({ planId: selectedPlanKey, promoCode: appliedCode || null })
      .then((res) => {
        if (stale) return;
        if (!res.data?.valid) return failed("کد وارد شده معتبر نیست.");
        setPreview({ planId: selectedPlanKey, code: appliedCode, result: res.data });
      })
      .catch((e) => {
        if (!stale) failed(getApiErrorMessage(e, "کد وارد شده معتبر نیست."));
      });
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, showingResult, selectedPlanKey, appliedCode]);

  const trimmedPromoCode = promoCode.trim();
  const currentPreview =
    preview && preview.planId === selectedPlanKey && preview.code === appliedCode
      ? preview.result
      : null;

  // Never guessed client-side: the previewed `finalPrice` (tax included), or the plan's own
  // price until the preview arrives.
  const totalPrice = selectedPlan
    ? currentPreview
      ? currentPreview.finalPrice
      : previewPending
        ? null
        : effectivePlanPrice(selectedPlan)
    : null;

  const selectPlan = (planId: number) => {
    setSelectedPlanId(planId);
    setAppliedCode("");
    setPromoError("");
  };

  const handlePromoCodeChange = (value: string) => {
    setPromoCode(value);
    setAppliedCode("");
    setPromoError("");
  };

  const handleApplyPromoCode = () => {
    setPromoError("");
    if (!selectedPlan) {
      setPromoError("ابتدا یک طرح اشتراک را انتخاب کنید.");
      return;
    }
    setAppliedCode(trimmedPromoCode);
  };

  const handlePurchase = async () => {
    if (checkoutStarted.current || openingResult || showingResult || pendingInvoice || (isLoggedIn && invoices.isPending)) return;
    setError("");
    if (navigator.onLine === false) {
      setError("اتصال اینترنت قطع است. پس از اتصال دوباره تلاش کنید.");
      return;
    }
    if (!isLoggedIn) {
      router.push(getLoginHref(purchaseHref));
      return;
    }
    if (!selectedPlan) {
      setError("لطفاً یکی از طرح‌های اشتراک را انتخاب کنید.");
      return;
    }
    checkoutStarted.current = true;
    try {
      const res = await checkout({
        planId: selectedPlan.id,
        promoCode: promoCode.trim() || null,
      });
      if (res.data) {
        const invoice = res.data;
        openResult(() => router.replace(invoiceHref(invoice.publicId || invoice.id)));
      }
    } catch (e) {
      setError(getApiErrorMessage(e, "ثبت سفارش اشتراک ناموفق بود."));
      void invoices.refetch();
    } finally {
      checkoutStarted.current = false;
    }
  };

  return (
    <div className="flex flex-col gap-6 px-safe-area pb-40 pt-5">
      <BackHeader
        title="خرید اشتراک"
        fallbackHref={fromOnboarding && isLoggedIn ? RouteAddress.ONBOARDING.BASE : RouteAddress.PROFILE.BASE}
      />

      {invoice != null ? (
        <>
          <section className="rounded-[24px] bg-primary/10 p-5 text-center">
            <p className="text-sm font-bold text-foreground">
              {invoice.status === PlatformInvoiceStatus.Paid ? "خرید اشتراک انجام شد." : platformInvoiceStatusLabel(invoice.status)}
            </p>
            <p className="mt-2 text-xs text-foreground-muted">
              شماره فاکتور: {invoice.id}
              {invoice.grandTotal != null
                ? ` — مبلغ: ${
                    invoice.grandTotal === 0 ? "رایگان" : `${formatRialAsToman(invoice.grandTotal)} تومان`
                  }`
                : ""}
            </p>
            {invoice.status === PlatformInvoiceStatus.Pending && (
              <button
                type="button"
                disabled={invoices.isFetching}
                onClick={() => void invoices.refetch()}
                className="mx-auto mt-3 block min-h-11 text-sm text-primary underline"
              >
                بررسی دوباره وضعیت فاکتور
              </button>
            )}
            {ownedSalonCount > 0 ? (
              <button
                type="button"
                onClick={() => router.push(RouteAddress.DASHBOARD.BASE)}
                className="mt-4 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
              >
                رفتن به پنل سالن
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.push(RouteAddress.ONBOARDING.BASE)}
                className="mt-4 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
              >
                رفتن به ثبت سالن
              </button>
            )}
          </section>
          {subscription ? <MySubscriptionCard subscription={subscription} /> : null}
        </>
      ) : invoiceKey !== undefined ? (
        <section className="grid gap-3 rounded-[24px] bg-surface-secondary p-5" aria-live="polite">
          {!hydrated ? <p>در حال بررسی حساب…</p> : !isLoggedIn ? (
            <Link className="text-primary underline" href={getLoginHref(invoiceHref(invoiceKey))}>ورود برای مشاهده فاکتور</Link>
          ) : invoices.isPending ? <p>در حال دریافت فاکتور…</p> : invoices.isError ? (
            <>
              <p>دریافت فاکتور ناموفق بود.</p>
              <button type="button" className="justify-self-start text-primary underline" onClick={() => void invoices.refetch()}>
                تلاش دوباره
              </button>
            </>
          ) : <p>این فاکتور در حساب شما پیدا نشد.</p>}
          <Link className="text-primary underline" href={purchaseHref}>بازگشت به اشتراک‌ها</Link>
        </section>
      ) : (
        <>
          {subscription ? <MySubscriptionCard subscription={subscription} /> : null}

          {/* Plans */}
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-bold text-foreground">
              {subscription ? "تمدید یا خرید طرح جدید" : "انتخاب طرح اشتراک"}
            </h2>

            {plansLoading && (
              <p className="text-sm text-foreground-muted">
                در حال بارگذاری طرح‌ها…
              </p>
            )}
            {plansError && (
              <p className="text-sm text-error">خطا در دریافت طرح‌ها</p>
            )}
            {!plansLoading && !plansError && displayPlans.length === 0 && (
              <p className="text-sm text-foreground-muted">طرحی یافت نشد.</p>
            )}

            <div className="flex flex-col gap-3">
              {displayPlans.map((plan) => {
                const selected = selectedPlan?.id === plan.id;
                const price = effectivePlanPrice(plan);
                const hasCampaign =
                  typeof plan.campaignPrice === "number" &&
                  plan.campaignPrice < plan.price;

                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => selectPlan(plan.id)}
                    className={cn(
                      "flex flex-col gap-1 rounded-[20px] px-4 py-4 text-right transition",
                      selected
                        ? "bg-primary/15 ring-1 ring-primary"
                        : "bg-surface-tertiary"
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] font-bold text-foreground">
                        {plan.name} · {plan.durationMonths} ماهه
                      </span>
                      <span className="text-sm">
                        {hasCampaign && (
                          <span className="me-2 text-xs text-foreground-muted line-through">
                            {formatRialAsToman(plan.price)}
                          </span>
                        )}
                        <span className="font-bold text-foreground">
                          {formatRialAsToman(price)} تومان
                        </span>
                      </span>
                    </div>
                    {plan.description && (
                      <p className="text-xs text-foreground-muted">
                        {plan.description}
                      </p>
                    )}
                    {hasCampaign && (
                      <p className="mt-1 w-fit rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                        {planDiscountLabel(plan)}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Payment methods (decorative / disabled) */}
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-bold text-foreground">
              روش‌های پرداخت
            </h2>
            <div className="flex flex-col gap-2">
              <div className="flex cursor-not-allowed items-center gap-3 rounded-[16px] bg-surface-tertiary p-4 opacity-60">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-background-tertiary">
                  <CreditCardIcon size={20} className="text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-[14px] font-bold text-foreground">
                    پرداخت آنلاین با کارت بانکی
                  </p>
                  <p className="mt-0.5 text-[12px] text-foreground-muted">
                    به‌زودی
                  </p>
                </div>
              </div>
              <div className="flex cursor-not-allowed items-center gap-3 rounded-[16px] bg-surface-tertiary p-4 opacity-60">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-background-tertiary">
                  <ReceiptIcon size={20} className="text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-[14px] font-bold text-foreground">
                    پرداخت کارت به کارت
                  </p>
                  <p className="mt-0.5 text-[12px] text-foreground-muted">
                    ارسال رسید واریز برای بررسی توسط پشتیبانی
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Discount code accordion */}
          <section className="rounded-[20px] bg-surface-tertiary p-4">
            <button
              type="button"
              onClick={() => setDiscountOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 text-right"
            >
              <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                <PercentIcon size={18} className="text-primary" />
                کد تخفیف دارید؟
              </span>
              {discountOpen ? (
                <CaretUpIcon size={18} className="text-foreground-muted" />
              ) : (
                <CaretDownIcon size={18} className="text-foreground-muted" />
              )}
            </button>
            {discountOpen && (
              <div className="mt-3 flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    value={promoCode}
                    onChange={(e) => handlePromoCodeChange(e.target.value)}
                    placeholder="کد تخفیف را وارد کنید"
                    className="min-w-0 flex-1 rounded-2xl bg-background-secondary px-4 py-3 text-foreground outline-none"
                  />
                  <button
                    type="button"
                    disabled={previewPending || !trimmedPromoCode || !isLoggedIn}
                    onClick={handleApplyPromoCode}
                    className="shrink-0 rounded-2xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-40"
                  >
                    {previewPending ? "در حال بررسی…" : "ثبت"}
                  </button>
                </div>
                {promoError && (
                  <p className="text-xs text-error">{promoError}</p>
                )}
                {currentPreview && appliedCode && (
                  <p className="text-xs text-primary">
                    کد تخفیف معتبر است
                    {(currentPreview.promoDiscount ?? 0) > 0
                      ? ` — ${formatRialAsToman(currentPreview.promoDiscount)} تومان تخفیف کد اعمال شد.`
                      : "."}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Consultation (decorative / disabled) */}
          <section className="flex items-center gap-3 rounded-[20px] bg-surface-tertiary p-4 opacity-60">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-background-tertiary">
              <HandshakeIcon size={20} className="text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-[14px] font-bold text-foreground">
                برای خرید نیاز به مشاوره دارید؟
              </p>
              <p className="mt-0.5 text-[12px] text-foreground-muted">
                این بخش به‌زودی فعال می‌شود.
              </p>
            </div>
          </section>

          {/* FAQ accordion */}
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-bold text-foreground">
              در مورد خرید اشتراک سوالی دارید؟
            </h2>
            <div className="flex flex-col gap-2">
              {FAQ_ITEMS.map((item, i) => {
                const open = openFaqIndex === i;
                return (
                  <div
                    key={item.question}
                    className="rounded-[16px] bg-surface-tertiary p-4"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(open ? null : i)}
                      className="flex w-full items-center justify-between gap-3 text-right"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        {open && (
                          <CheckCircleIcon
                            size={16}
                            weight="fill"
                            className="shrink-0 text-primary"
                          />
                        )}
                        {item.question}
                      </span>
                      {open ? (
                        <CaretUpIcon
                          size={16}
                          className="shrink-0 text-foreground-muted"
                        />
                      ) : (
                        <CaretDownIcon
                          size={16}
                          className="shrink-0 text-foreground-muted"
                        />
                      )}
                    </button>
                    {open && (
                      <p className="mt-3 text-xs leading-6 text-foreground-muted">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

        </>
      )}

      {!showingResult && (
        <div className="fixed bottom-0 left-0 right-0 z-20 flex justify-center bg-background/95 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="flex w-full max-w-[600px] flex-col gap-2">
            {error && (
              <p className="rounded-2xl bg-error/10 px-4 py-3 text-xs text-error">
                {error}
              </p>
            )}
            {purchaseBlocked && (
              <p className="rounded-2xl bg-primary/10 px-4 py-3 text-xs text-foreground">
                تا شروع اشتراک (پس از تأیید سالن) خرید دوباره ممکن نیست.
              </p>
            )}
            {currentPreview && (
              <PriceBreakdown preview={currentPreview} />
            )}
            <p className="text-center text-xs text-foreground-muted">
              مبلغ قابل پرداخت:{" "}
              <span className="font-bold text-foreground">
                {totalPrice == null
                  ? "—"
                  : totalPrice === 0
                    ? "0 تومان"
                    : `${formatRialAsToman(totalPrice)} تومان`}
              </span>
            </p>
            <button
              type="button"
              disabled={checkoutPending || openingResult || !selectedPlan || purchaseBlocked ||
                !!pendingInvoice || (isLoggedIn && invoices.isPending)}
              onClick={handlePurchase}
              className="rounded-full bg-primary py-4 text-sm font-bold text-primary-foreground disabled:opacity-40"
            >
              {checkoutPending
                ? "در حال ثبت…"
                : isLoggedIn
                  ? "خرید اشتراک"
                  : "ورود و خرید اشتراک"}
            </button>
            {pendingInvoice && (
              <Link href={invoiceHref(pendingInvoice.publicId || pendingInvoice.id)} className="text-center text-sm text-primary underline">
                مشاهده فاکتور در انتظار پرداخت
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
