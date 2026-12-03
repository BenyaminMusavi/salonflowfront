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
      <p className="leading-8 text-foreground-muted">
        برای سالن یک صفحهٔ عمومی بسازید تا مشتری خدمات، موقعیت و ساعت کاری را ببیند و نوبت بگیرد.
        نوبت‌های حضوری و آنلاین را در یک برنامه ببینید و زمان‌های کاری هر نفر را جدا تنظیم کنید.
      </p>
      <p className="leading-8 text-foreground-muted">
        برای شروع، اطلاعات سالن و شعبه، خدمات و برنامهٔ کاری را وارد کنید و پروفایل را برای بررسی بفرستید.
        پس از تأیید می‌توانید لینک عمومی سالن را با مشتریان به اشتراک بگذارید.
      </p>
      <Link href={RouteAddress.ONBOARDING.BASE} className="inline-block rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
        شروع ثبت سالن
      </Link>
    </article>
  );
}
