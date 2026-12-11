import Link from "next/link";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_NUMBER } from "@/shared/data/supportContact";

export const metadata = { title: "پرسش‌های پرتکرار" };

const questions = [
  ["چطور نوبت بگیرم؟", "خدمت را انتخاب کنید. برای دیدن نزدیک‌ترین زمان، «اولین نوبت» را بزنید یا متخصص دلخواهتان را انتخاب کنید. قبل از ثبت، زمان، مبلغ و شرایط لغو را بررسی کنید."],
  ["چقدر باید آنلاین پرداخت کنم؟", "در مرحله تأیید، مبلغ قابل پرداخت را ببینید. در پیش‌پرداخت کامل، تمام هزینه خدمت و در بیعانه درصدی یا ثابت، بخشی از آن را هنگام رزرو می‌پردازید."],
  ["پول از حسابم کم شده ولی نتیجه پرداخت مشخص نیست. چه کنم؟", "از «نوبت‌های من» جزئیات نوبت را باز کنید و «بررسی دوباره وضعیت» را بزنید. تا روشن شدن نتیجه دوباره پرداخت نکنید. اگر نوبت را نمی‌بینید، با کد پیگیری بانکی و زمان پرداخت با پشتیبانی تماس بگیرید."],
  ["چطور نوبتم را لغو کنم؟", "در «نوبت‌های من» نوبت را باز کنید. اگر امکان لغو دارید، شرایط و جریمه احتمالی را قبل از تأیید بخوانید. مبلغ بازگشتی به شرایط همان نوبت بستگی دارد."],
  ["چطور بازگشت وجه را پیگیری کنم؟", "جزئیات پرداخت نوبت و تراکنش‌های کیف پول را بررسی کنید. اگر وضعیت مشخص نیست، شماره نوبت و کد پیگیری را برای تماس با پشتیبانی آماده کنید."],
  ["اگر سالن بسته بود یا متخصص حضور نداشت چه کنم؟", "در جزئیات نوبت، اگر گزینه «ثبت اعتراض» فعال است، موضوع را در مهلت نمایش‌داده‌شده ثبت کنید. در غیر این صورت با پشتیبانی تماس بگیرید."],
];

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-safe-area py-6 pb-32">
      <Link href="/profile" className="text-primary">بازگشت به پروفایل</Link>
      <h1 className="text-xl font-bold">پرسش‌های پرتکرار</h1>
      {questions.map(([question, answer]) => (
        <details key={question} className="rounded-2xl bg-surface-secondary p-4">
          <summary className="cursor-pointer font-semibold leading-7">{question}</summary>
          <p className="mt-2 text-sm leading-7">{answer}</p>
        </details>
      ))}
      <a className="block rounded-2xl bg-primary p-4 text-center text-primary-foreground" href={"tel:" + SUPPORT_PHONE_NUMBER}>
        تماس با پشتیبانی <bdi dir="ltr">{SUPPORT_PHONE_DISPLAY}</bdi>
      </a>
    </main>
  );
}
