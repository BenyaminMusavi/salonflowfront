import { businessMetadata, businessPages } from "@/shared/seo/businessSeo";

const page = businessPages.features;
export const metadata = businessMetadata(page);

const features = [
  ["نوبت‌دهی", "نوبت‌های ثبت‌شده از صفحهٔ سالن و نوبت‌هایی که حضوری یا تلفنی ثبت می‌کنید در برنامهٔ سالن دیده می‌شوند."],
  ["خدمات و برنامهٔ پرسنل", "قیمت و مدت خدمت، برنامهٔ هفتگی، روزهای استثنا و خدمات قابل ارائهٔ هر نفر را تنظیم کنید."],
  ["رزروهای مشتری", "سوابق نوبت مشتری را در پنل سالن مرور کنید و نوبت بعدی را با خدمت و ساعت مناسب ثبت کنید."],
  ["صندوق و تسویه", "در پنل مالک، صندوق روز، گزارش عملکرد و تسویهٔ پرسنل را پیگیری کنید."],
];

export default function BusinessFeaturesPage() {
  return (
    <article className="space-y-5">
      <h1 className="text-2xl font-bold">{page.title}</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        {features.map(([title, description]) => (
          <section key={title} className="rounded-2xl border border-input-border bg-surface p-4">
            <h2 className="font-bold">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-foreground-muted">{description}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
