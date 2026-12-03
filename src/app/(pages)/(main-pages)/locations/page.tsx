import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getIndexableLocalPages, getLocalRegistry, LOCAL_DISCOVERY_PATH } from "@/shared/seo/localDiscovery";
import { NOINDEX_FOLLOW_ROBOTS } from "@/shared/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const pages = await getIndexableLocalPages();
  return {
    title: "سالن‌ها بر اساس موقعیت",
    description: "سالن‌ها و خدمات قابل‌مشاهده را بر اساس شهر و محدوده پیدا کنید.",
    ...(pages.length ? { alternates: { canonical: LOCAL_DISCOVERY_PATH } } : { robots: NOINDEX_FOLLOW_ROBOTS }),
  };
}

export default async function LocationDirectory() {
  await connection();
  if (!getLocalRegistry().length) notFound();
  const pages = await getIndexableLocalPages();
  return (
    <article className="mx-auto max-w-[720px] space-y-4 px-4 pb-32 pt-24">
      <h1 className="text-2xl font-bold">سالن‌ها بر اساس موقعیت</h1>
      {pages.length ? (
        <ul className="grid gap-3">
          {pages.map(({ path, title }) => (
            <li key={path}><Link href={path} className="block rounded-xl border border-input-border p-4 text-primary">{title}</Link></li>
          ))}
        </ul>
      ) : <p>در حال حاضر فهرست آماده‌ای برای نمایش وجود ندارد.</p>}
      <Link href="/search" className="inline-block text-primary">جستجوی همهٔ سالن‌ها</Link>
    </article>
  );
}
