import Link from "next/link";
import { connection } from "next/server";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { ISubscriptionPlan } from "@/services/domains/subscriptions/types/subscriptions.type";
import { RouteAddress } from "@/shared/data/routeAddress";
import { businessMetadata, businessPages } from "@/shared/seo/businessSeo";
import { serverApiGet } from "@/shared/seo/serverApi";
import { formatToman } from "@/shared/utils/salonDisplay";
import { PricingVisit } from "@/app/common/SeoTelemetry";
import { telemetryEnabled } from "@/shared/seo/telemetry";

const page = businessPages.pricing;
export const metadata = businessMetadata(page);
export default async function BusinessPricingPage() {
  await connection();
  const response = await serverApiGet<ISubscriptionPlan[]>(API_ADDRESS.SUBSCRIPTIONS.PLANS, { revalidate: 300 });
  const plans = response.status === "ok" && Array.isArray(response.data)
    ? response.data.filter((plan) => plan.name?.trim() && Number.isInteger(plan.durationMonths)
      && plan.durationMonths > 0 && Number.isFinite(plan.price) && plan.price >= 0)
    : null;

  return (
    <article className="space-y-5">
      {telemetryEnabled && <PricingVisit />}
      <h1 className="text-2xl font-bold">{page.title}</h1>
      <p className="leading-8 text-foreground-muted">
        مبلغ پایه برای کل دوره است. اگر تخفیفی اعمال شود، مبلغ نهایی را پیش از پرداخت در فرایند خرید می‌بینید.
      </p>
      {plans?.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {plans.map((plan) => (
            <li key={plan.id} className="rounded-2xl border border-input-border bg-surface p-4">
              <h2 className="font-bold">{plan.name}</h2>
              <p className="mt-2">{formatToman(plan.price / 10)} تومان برای {plan.durationMonths} ماه</p>
              {plan.description && <p className="mt-2 text-sm text-foreground-muted">{plan.description}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-foreground-muted">
          {plans ? "در حال حاضر دورهٔ فعالی برای خرید وجود ندارد." : "تعرفه‌ها فعلاً در دسترس نیستند. کمی بعد دوباره بررسی کنید."}
        </p>
      )}
      <Link href={RouteAddress.ONBOARDING.BASE} className="inline-block rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
        شروع ثبت سالن
      </Link>
    </article>
  );
}
