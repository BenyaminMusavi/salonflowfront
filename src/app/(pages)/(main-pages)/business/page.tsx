import Link from "next/link";
import { RouteAddress } from "@/shared/data/routeAddress";
import { businessMetadata, businessPages } from "@/shared/seo/businessSeo";

const page = businessPages.overview;
export const metadata = businessMetadata(page);

export default function BusinessPage() {
  return (
    <article className="space-y-5">
      <h1 className="text-2xl font-bold">{page.title} صفا</h1>
      <p>{page.description}</p>
      <div className="flex flex-wrap items-center gap-4">
        <Link href={RouteAddress.ONBOARDING.BASE} className="inline-block rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
          شروع ثبت سالن
        </Link>
        <Link href={businessPages.pricing.path} className="text-sm font-bold text-primary">
          مشاهدهٔ تعرفه‌ها
        </Link>
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">رزرو از صفحهٔ خود سالن</h2>
        <p className="leading-8 text-foreground-muted">
          مشتری از لینک سالن، خدمات، موقعیت و ساعت کاری را می‌بیند و برای زمان‌های قابل رزرو نوبت می‌گیرد.
          نوبت‌های آنلاین، حضوری و تلفنی را در یک برنامه ببینید و زمان کاری هر نفر را جدا تنظیم کنید.
        </p>
        <Link href={RouteAddress.SEARCH.BASE} className="text-sm font-bold text-primary">
          مشاهدهٔ سالن‌های فعال در صفا
        </Link>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">مراحل راه‌اندازی نوبت‌دهی</h2>
        <ol className="list-decimal space-y-1 ps-5 leading-8 text-foreground-muted">
          <li>با شماره موبایل وارد شوید و اطلاعات سالن و شعبه را ثبت کنید.</li>
          <li>خدمات، قیمت و برنامهٔ کاری را تنظیم کنید و پروفایل را برای بررسی بفرستید.</li>
          <li>پس از تأیید، لینک عمومی سالن را با مشتریان به اشتراک بگذارید.</li>
        </ol>
        <Link href={businessPages.features.path} className="text-sm font-bold text-primary">
          مشاهدهٔ امکانات پنل
        </Link>
      </section>
    </article>
  );
}
